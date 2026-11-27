# Getting started with ESPA

This guide sets up ESPA on one laptop, step by step. Do the **one-time setup** once; after that, starting ESPA takes a minute (see "Every time you use ESPA").

You need: a laptop with **16 GB of RAM**, about **10 GB of free disk space**, and internet for the setup only. ESPA itself runs offline: student papers never leave the laptop.

To understand what ESPA does behind the screen (how it scores papers, how the chat works), read **HOW_IT_WORKS.md** in the same folder, or open the **How it works** page inside ESPA once it's running.

The steps are written for **Windows**. On a Mac they're the same, except that you use the **Terminal** app wherever this guide says PowerShell, and Ollama's icon is in the menu bar at the top instead of near the clock.

---

## One-time setup (about 30–60 minutes, mostly downloads)

### Step 1: Install Node.js

Node.js runs ESPA.

1. Go to **https://nodejs.org** and download the **LTS** version.
2. Run the installer and click **Next** through every screen, keeping the default options.

**Check it worked:** open the Start menu, type **PowerShell**, open it, then type this and press Enter:

```
node --version
```

You should see a version like `v22.18.0` or higher (for example `v24.1.0`).

Then check that `npm` (installed with Node.js) is allowed to run:

```
npm --version
```

If you see a number, close PowerShell and continue. If instead you see a red error saying **"running scripts is disabled on this system"**, Windows is blocking it. Run this once, type **Y** and press Enter when asked:

```
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Then run `npm --version` again; it should now show a number. This only affects your own Windows account.

### Step 2: Install Ollama

Ollama runs the AI model on the laptop.

1. Go to **https://ollama.com/download** and download it for Windows.
2. Run the installer. When it finishes, Ollama runs quietly in the background; you'll see a small llama icon near the clock.

### Step 3: Download the AI model

Open **PowerShell** again and run:

```
ollama pull qwen3.5:9b
```

This downloads about **6.6 GB**, so it can take a while. **Check it worked:** run `ollama list`. You should see `qwen3.5:9b` in the list.

### Step 4: Get the ESPA folder and put it somewhere permanent

You either received ESPA as a zip file, or you can download it from GitHub:

- **From a zip file:** unzip it.
- **From GitHub:** sign in to GitHub with an account that has access to the ESPA project (it's private), open **https://github.com/reigniell/ESPA-REPO**, click the green **Code** button, then **Download ZIP**, and unzip it.

Move the unzipped folder to a place you won't move it from, for example `Documents\ESPA`. Open it and check you can see `README.md`, this guide and folders named `backend` and `frontend`. If you only see one folder inside, open that one: that's the ESPA folder.

### Step 5: Open PowerShell inside the ESPA folder

1. Open the ESPA folder in File Explorer (the one that contains `README.md` and this guide).
2. Click the **address bar** at the top, type `powershell`, and press **Enter**.

A PowerShell window opens, already inside the ESPA folder. Use this way of opening PowerShell for every command below.

### Step 6: Install ESPA

In that PowerShell window, run these three commands one at a time, waiting for each to finish:

```
npm install
npm run seed
npm run build
```

- `npm install` downloads what ESPA needs (a few minutes). Warnings in yellow are normal; only a red **ERR!** means something went wrong.
- `npm run seed` creates the database, loads a sample list of past research, and creates the **first admin account**.
- `npm run build` prepares the website.

> **Important:** `npm run seed` prints the admin's email (`admin@espa.local`) and a **password that is shown only once**. Write the password down before closing the window. If you lose it, see "Problems and fixes".

### Step 7: Start ESPA and load the real past research

ESPA warns students when their title or idea matches a past CCS study, so it needs the list of past studies. The seed only loaded a sample list; the real one (all 53 theses of batch 2026) comes with ESPA.

1. Start ESPA as described in "Every time you use ESPA" below, and log in with `admin@espa.local` and the password from Step 6. To replace that password with one you'll remember, click your name at the top right.
2. On the admin page, open **Past research**.
3. Click **Import CSV file** and choose `past_research_2026.csv` from the ESPA folder's `datasets\final` folder.
4. Leave **"Replace existing records"** unticked. The sample studies stay alongside the real ones until the complete list of past theses is ready; then import it with the box ticked.

Setup is done.

---

## Every time you use ESPA

1. **Check Ollama is running:** look for the llama icon near the clock. If it isn't there, open **Ollama** from the Start menu.
2. **Start ESPA:** open PowerShell in the ESPA folder (Step 5) and run:
   ```
   npm start
   ```
   **Leave this window open** while you use ESPA. Closing it stops ESPA.
3. **Open ESPA:** in your browser, go to **http://localhost:5000**

To stop ESPA, click the PowerShell window and press **Ctrl + C**, or just close the window.

**Quick check before a demo or consultation:** open **http://localhost:5000/api/health**.

| It says | Meaning |
|---|---|
| `"ai":"ready"` | Everything is working |
| `"ai":"model-missing"` | Ollama is running but the model isn't downloaded: redo Step 3 |
| `"ai":"unreachable"` | Ollama isn't running: open Ollama from the Start menu |

---

## First things to do in ESPA

1. **Make a second admin account** (Users page) as a backup. ESPA sends no emails, so if the only admin forgets their password, nobody can reset it.
2. **Create faculty accounts** on the Users page. Students make their own accounts on the Register page.

| Role | Can do |
|---|---|
| Student | Write concept papers, have ESPA evaluate them, brainstorm with the AI personas, ask faculty members to review a paper, read those reviews |
| Faculty | Read the papers students asked them to review, with ESPA's evaluation; write their own score, verdict and comments |
| Admin | See every proposal, manage accounts (including password resets), view and import past research |

The **bell** at the top tells faculty when a student asks them to review a paper, and students when a faculty member reviews theirs. It checks for news every 30 seconds.

---

## What to expect

- **Evaluations are slow: about 5–10 minutes per paper** on a laptop without a graphics card. A timer shows how long it has been running. The result is saved even if you leave the page; open the proposal again later to see it.
- **The first evaluation or chat after starting** takes up to a minute longer while the AI model loads.
- **Chat replies** can take a minute or two before the first words appear.
- **Close heavy programs** (games, video editors, many browser tabs) while using ESPA. The AI model needs about 8–9 GB of the laptop's 16 GB.

### Current limitations (please read before the consultation)

- **Scores are estimates and are not validated against the panel.** ESPA's weaknesses and strengths are specific and quote the paper. The AI's own scores run about 20–30 points below the panel's, so ESPA adjusts them with a calibration trained on past panel results, and that adjusted score is what you see. It failed one of its two test rules, so it can still pass a paper the panel disapproved, or the other way round. Treat the score as a guide and the listed weaknesses and improvement steps as the useful part. The **How it works** page explains the adjustment.
- **The past-research list covers batch 2026 only** (plus the sample studies). Duplicate warnings can't catch matches with older theses until their list is imported.
- **The AI model (Qwen 3.5 9B)** was chosen because it's the most capable one that fits a 16 GB laptop. Its feedback is clearly better than the earlier model's; its scores are not.

---

## Using ESPA from other devices on the same Wi-Fi (optional)

Students or panelists can open ESPA on their own phones or laptops while it runs on your laptop:

1. On your laptop, open PowerShell and run `ipconfig`. Find **IPv4 Address**, for example `192.168.1.20`.
2. On the other device, connected to the **same Wi-Fi**, open `http://192.168.1.20:5000` (use your own address).
3. If Windows asks whether to allow Node.js on networks, choose **Private networks** and click **Allow**.

---

## Changing what ESPA asks the AI

Everything ESPA tells the AI is plain text in the **`prompts`** folder; you or the panel can read and edit it. Start with `prompts\README.md`, which explains each file and how to edit safely. Changes apply to the next evaluation, with no restart needed.

---

## Getting a new version of ESPA

When you receive an updated ESPA folder:

1. **Stop ESPA** (Ctrl + C in its PowerShell window).
2. **Keep your data:** copy `backend\espa.db` (all accounts, papers and evaluations) and `.env` (only if you made one) from the old folder into the new one, in the same places.
3. In the new folder, run `npm install`, then `npm run build`. Don't run `npm run seed` again; your copied database already has everything.
4. Start ESPA as usual.

---

## Problems and fixes

| Problem | Fix |
|---|---|
| `node` or `npm` "is not recognized" | Node.js isn't installed, or PowerShell was opened before installing it. Redo Step 1, then open a **new** PowerShell window |
| `npm` says "running scripts is disabled on this system" | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and answer **Y** (see Step 1) |
| `ollama` "is not recognized" | Redo Step 2, then open a new PowerShell window |
| `npm install` fails with a red **ERR!** | Check the internet connection and run it again. If it still fails, check `node --version` shows v22.18 or higher |
| ESPA says "The AI evaluator is not available" | Ollama isn't running: open it from the Start menu, then check http://localhost:5000/api/health |
| The page at localhost:5000 doesn't open | ESPA isn't running: do "Every time you use ESPA", step 2, and keep that window open |
| An error mentioning `EADDRINUSE` or port 5000 | ESPA is probably already running in another PowerShell window. Use that one, or close it first |
| An evaluation seems stuck | It can take up to 10 minutes. If it fails, check that Ollama is running and try again |
| The laptop becomes very slow | Close other programs; the AI model uses most of the memory while it works |
| No duplicate warnings for an obvious match | Check the real past research was imported (Step 7): the admin's Past research page lists every study |
| Forgot the admin password | Another admin can reset it on the Users page. If there's no other admin: stop ESPA, delete `backend\espa.db`, and run `npm run seed` again. **This erases all accounts and papers** |

If something else goes wrong, take a screenshot of the PowerShell window and the browser, and send both to the developer.
