// Test data for scripts/check_overflow.py: one student, faculty member and admin, and a proposal whose every
// user-typed or AI-written field holds a long word with no spaces. Usage: node scripts/overflow_seed.ts <new.db>
import { openDatabase } from '../backend/db.ts';
import { createUser } from '../backend/modules/auth/service.ts';
import { createChat } from '../backend/modules/chat/service.ts';
import { SECTIONS } from '../backend/modules/evaluation/types.ts';
import { addReview, createProposal, setReviewers } from '../backend/modules/proposals/service.ts';

const db = openDatabase(process.argv[2]);
const long = (n: number) => 'AOSJDKLJASJDAJSDLKAHSDLKJHASDKLJASHDKLJADSL'.repeat(n);

const student = createUser(db, { name: `Stu${long(2)}`, email: 'stu@espa.local', password: 'check-stu-pw', role: 'student', program: 'BSCS' });
const faculty = createUser(db, { name: `Fac${long(2)}`, email: 'fac@espa.local', password: 'check-fac-pw', role: 'faculty', program: null });
createUser(db, { name: 'Admin', email: 'adm@espa.local', password: 'check-adm-pw', role: 'admin', program: null });

const paper = Object.fromEntries(SECTIONS.map((s) => [s.key, s.key === 'title' ? long(6) : `Normal words, then ${long(4)} and more.`]));
const proposal = createProposal(db, student, paper as never);
setReviewers(db, student, proposal.id, [faculty.id]);

// Written straight to the table: a real evaluation needs the model.
const weakness = (point: string, severity: string) => ({ point, evidence: long(5), evidenceFound: true, severity });
db.prepare('INSERT INTO evaluations (proposal_id, sections, final_score, verdict, feedback, warnings, model) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
  proposal.id, JSON.stringify(paper), 42, 'Disapproved',
  JSON.stringify({
    weaknesses: [weakness(`No coherent text ${long(3)}`, 'critical'), weakness('Short point.', 'major')],
    strengths: [{ point: `Strength ${long(3)}`, evidence: long(4), evidenceFound: true }],
    improvementPlan: [`Step ${long(3)}`, 'Rewrite the title.'],
  }),
  JSON.stringify([
    { kind: 'similar-title', title: long(3), similarityPercent: 55, program: 'BSCS', year: 2024 },
    { kind: 'research-overlap', code: 'X1', title: long(3), year: 2023, severity: 'high', reason: `Same ${long(2)}` },
  ]),
  'qwen3.5:9b',
);
addReview(db, faculty, proposal.id, { finalScore: 70, verdict: 'Disapproved', comments: `Comment ${long(4)}` });

const { chat } = createChat(db, student, proposal.id);
db.prepare('UPDATE chats SET title = ? WHERE id = ?').run(long(3), chat.id);
db.prepare('INSERT INTO chat_messages (chat_id, role, persona, content) VALUES (?, ?, ?, ?), (?, ?, ?, ?)').run(
  chat.id, 'user', null, `Hi ${long(4)}`, chat.id, 'assistant', 'adviser', `Reply ${long(4)}\n\n\`${long(2)}\``,
);
db.prepare("INSERT INTO past_research (code, title, abstract, program, year) VALUES ('R1', ?, ?, 'BSCS', 2024)").run(long(4), long(6));
