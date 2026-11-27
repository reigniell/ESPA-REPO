"""Fine-tuned Qwen comparison (SPEC "Fine-tuned Qwen comparison"): QLoRA on one fold's training file, with the loss on the
verdict and score only, then an export Ollama can run. Settings are fixed in SPEC; don't change them here.

Usage (Colab, T4):
  python scripts/qlora_train.py --train qlora-train-f1.jsonl --out /content/qlora/f1 --export adapter|merged
      [--steps 2]          smoke run: stop after 2 optimizer steps
      [--ollama-check]     stop unless Ollama renders the prompt to the same tokens as training (Ollama must be running)
      [--fallback-4b]      bf16-style LoRA on Qwen3.5 4B, only if 9B doesn't fit (SPEC); recorded in run.json
Every run first checks, on every example, that the loss covers only the verdict and score tokens.
"""
import argparse, glob, json, os, subprocess, sys, time, urllib.request
os.environ.setdefault('PYTORCH_CUDA_ALLOC_CONF', 'expandable_segments:True')

from unsloth import FastLanguageModel  # before transformers, so Unsloth can patch it
import torch
import torch.nn.functional as F
from datasets import Dataset
from transformers import AutoTokenizer, DataCollatorForSeq2Seq, Trainer, TrainingArguments

SETTINGS = dict(rank=16, alpha=16, dropout=0, target_modules='all-linear', learning_rate=2e-4, epochs=3, batch=1,
                accumulation=4, warmup_steps=2, optimizer='adamw_8bit', fp16=True, seed=3407, max_tokens=12288)
OLLAMA_MODEL = 'qwen3.5:9b'

p = argparse.ArgumentParser()
p.add_argument('--train', required=True)
p.add_argument('--out', required=True)
p.add_argument('--export', choices=['adapter', 'merged'], required=True)
p.add_argument('--steps', type=int)
p.add_argument('--ollama-check', action='store_true')
p.add_argument('--ollama-url', default='http://localhost:11434')
p.add_argument('--fallback-4b', action='store_true')
p.add_argument('--llama-cpp', default='/content/llama.cpp')
args = p.parse_args()
model_name = 'unsloth/Qwen3.5-4B' if args.fallback_4b else 'unsloth/Qwen3.5-9B'
examples = [json.loads(line) for line in open(args.train)]
tok = AutoTokenizer.from_pretrained(model_name)


def render(prompt):
    """The request as the app sends it: one user message, thinking off (Ollama's think: false)."""
    return tok.apply_chat_template([{'role': 'user', 'content': prompt}], tokenize=False, add_generation_prompt=True, enable_thinking=False)


def encode(ex):
    """Token ids, and labels that are -100 except on tokens overlapping the verdict or score spans."""
    head = render(ex['prompt'])
    enc = tok(head + ex['target'] + '<|im_end|>', return_offsets_mapping=True, add_special_tokens=False)
    spans = [(len(head) + a, len(head) + b) for a, b in ex['spans']]
    labels = [t if any(s < b and a < e for a, b in spans) else -100 for t, (s, e) in zip(enc['input_ids'], enc['offset_mapping'])]
    return enc['input_ids'], labels


def post(path, body):
    req = urllib.request.Request(args.ollama_url + path, json.dumps(body).encode(), {'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(req, timeout=900))


encoded = [encode(ex) for ex in examples]

# The mask: on every example, the trained tokens spell the verdict and score (plus JSON punctuation), and nothing else.
for ex, (ids, labels) in zip(examples, encoded):
    trained = tok.decode([t for t, l in zip(ids, labels) if l != -100])
    wanted = ''.join(ex['target'][a:b] for a, b in ex['spans'])
    bare = lambda text: text.translate(str.maketrans('', '', '" ,:{}\n'))
    assert bare(trained) == bare(wanted), f"{ex['id']}: trains on {trained!r}, not {wanted!r}"
longest = max(len(ids) for ids, _ in encoded)
assert longest <= SETTINGS['max_tokens'], f'an example has {longest} tokens, over {SETTINGS["max_tokens"]}; nothing is cut'
print(f'Mask check passed on {len(examples)} examples; longest {longest} tokens')

# The chat template: Ollama, from an empty cache, must count the same prompt tokens as training renders.
if args.ollama_check:
    prompt = examples[0]['prompt']
    post('/api/generate', {'model': OLLAMA_MODEL, 'keep_alive': 0})
    r = post('/api/chat', {'model': OLLAMA_MODEL, 'messages': [{'role': 'user', 'content': prompt}], 'think': False, 'stream': False,
                           'options': {'num_predict': 1, 'num_ctx': SETTINGS['max_tokens'], 'temperature': 0}})
    post('/api/generate', {'model': OLLAMA_MODEL, 'keep_alive': 0})  # free the GPU for training
    ours = len(tok(render(prompt), add_special_tokens=False)['input_ids'])
    if r['prompt_eval_count'] != ours:
        sys.exit(f'Chat template mismatch: Ollama counts {r["prompt_eval_count"]} prompt tokens, training renders {ours}. Stop.')
    print(f'Chat template check passed: {ours} prompt tokens in both')

started = time.time()
model, _ = FastLanguageModel.from_pretrained(model_name=model_name, max_seq_length=longest, load_in_4bit=not args.fallback_4b,
                                             load_in_16bit=args.fallback_4b,
                                             unsloth_tiled_mlp=True,
                                             attn_implementation='sdpa')
# Qwen3.5 loads with its vision tower, which text-only training never uses: free it, so LoRA goes on the language model only.
for owner in (model, getattr(model, 'model', None)):
    if owner is not None and hasattr(owner, 'visual'):
        del owner.visual
torch.cuda.empty_cache()
print(f'Vision tower dropped; GPU memory in use {torch.cuda.memory_allocated() / 2**30:.1f} GB')
model = FastLanguageModel.get_peft_model(model, r=SETTINGS['rank'], target_modules=SETTINGS['target_modules'], lora_alpha=SETTINGS['alpha'],
                                         lora_dropout=SETTINGS['dropout'], bias='none', use_gradient_checkpointing='unsloth',
                                         random_state=SETTINGS['seed'])
data = Dataset.from_list([{'input_ids': ids, 'attention_mask': [1] * len(ids), 'labels': labels} for ids, labels in encoded])


class SpanTrainer(Trainer):
    """The masked loss on the trained positions only: the same loss as labels of -100 everywhere else, without
    full-vocabulary logits for all ~10k positions of a paper (those alone overflow a T4)."""

    def compute_loss(self, model, inputs, return_outputs=False, num_items_in_batch=None):
        labels = inputs['labels']
        net = model.get_base_model()
        hidden = net.model(input_ids=inputs['input_ids'], attention_mask=inputs['attention_mask']).last_hidden_state
        rows, cols = (labels[:, 1:] != -100).nonzero(as_tuple=True)  # position t predicts token t + 1
        logits = net.lm_head(hidden[rows, cols]).float()
        loss = F.cross_entropy(logits, labels[rows, cols + 1], reduction='sum')
        return loss / (num_items_in_batch if num_items_in_batch is not None else len(rows))


trainer = SpanTrainer(
    model=model,
    train_dataset=data,
    data_collator=DataCollatorForSeq2Seq(tok, padding=True),
    args=TrainingArguments(
        output_dir=f'{args.out}/trainer', per_device_train_batch_size=SETTINGS['batch'],
        gradient_accumulation_steps=SETTINGS['accumulation'], num_train_epochs=SETTINGS['epochs'], max_steps=args.steps or -1,
        learning_rate=SETTINGS['learning_rate'], lr_scheduler_type='linear', warmup_steps=SETTINGS['warmup_steps'],
        optim=SETTINGS['optimizer'], fp16=SETTINGS['fp16'], bf16=False, seed=SETTINGS['seed'], logging_steps=1,
        save_strategy='no', report_to='none'),
)
trainer.train()
minutes = (time.time() - started) / 60
losses = [round(h['loss'], 4) for h in trainer.state.log_history if 'loss' in h]
print(f'Trained in {minutes:.1f} min; loss per step {losses}; peak GPU memory {torch.cuda.max_memory_reserved() / 2**30:.1f} GB')

model.save_pretrained(f'{args.out}/adapter')
if args.export == 'adapter':
    # Ollama's documented route: a GGUF LoRA adapter, used with ADAPTER on top of the same base model.
    subprocess.run([sys.executable, f'{args.llama_cpp}/convert_lora_to_gguf.py', f'{args.out}/adapter', '--base-model-id', model_name,
                    '--outfile', f'{args.out}/adapter.gguf'], check=True)
else:
    model.save_pretrained_gguf(f'{args.out}/gguf', tok, quantization_method='q4_k_m')

json.dump({'model': model_name, 'fallback4b': args.fallback_4b, 'settings': SETTINGS, 'steps': args.steps, 'examples': len(examples),
           'ids': [ex['id'] for ex in examples], 'longestTokens': longest, 'lossPerStep': losses, 'minutes': round(minutes, 1),
           'peakGpuGb': round(torch.cuda.max_memory_reserved() / 2**30, 1), 'export': args.export,
           'gguf': sorted(glob.glob(f'{args.out}/**/*.gguf', recursive=True))}, open(f'{args.out}/run.json', 'w'), indent=1)
