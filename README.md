# ESPA: Expert System for Proposal Assessment

**Feedback on a Title Proposal concept paper before it reaches the panel.** ESPA is a web app for the College of Computer Studies at LSPU Sta. Cruz. Students write their concept paper in it and get an estimated score, a verdict, specific weaknesses and an improvement plan, plus a check against past CCS research. Faculty review the papers they're asked to, and admins manage the whole system.

The AI runs on the same computer as ESPA, so student papers never leave it.

![ESPA's first page, with Log in and Create account buttons](thesis/screenshots/01_landing.png)

**[Set it up](GETTING_STARTED.md)** · **[How it works](HOW_IT_WORKS.md)** · **[For developers](DEVELOPMENT.md)**

---

## Write the paper, section by section

The proposal builder follows the CCS concept paper form, from the Project Title to the References. While the student types the title, ESPA compares it with past CCS studies and lists the similar ones, so they can check their study is different before they go further.

![The proposal builder, with the paper's sections on the left and a list of similar past titles under the title](thesis/screenshots/06_proposal_builder.png)

## Get feedback in minutes

Clicking **Evaluate** has the AI read the whole paper the way a panelist would. The results page shows:

- an **estimated score** out of 100, adjusted to the panel's scale, with the Rating Sheet verdict and whether the paper is likely to pass;
- **possible duplicates** among past CCS research, with the AI's reason for each;
- **weaknesses** (critical, major or minor) and **strengths**, each quoting the words in the paper it's based on;
- an **improvement plan**, most important step first.

Every evaluation is saved with a copy of the paper, so students can compare their revisions.

![An evaluation result: a score of 85, Approved with Revisions, likely to pass, and a list of possible duplicates](thesis/screenshots/16_evaluation_result.png)

## Brainstorm with three AI personas

Before or after writing, students can talk an idea through with a **Research Adviser**, a **technical expert** for their program, or an **Academic Editor**. When the chat is about one of their papers, the AI has read the paper, its latest evaluation and the related past studies. Chats are private.

![A brainstorm chat with the Research Adviser about how the study differs from earlier systems](thesis/screenshots/17_brainstorm.png)

## Faculty review, with ESPA's evaluation beside them

A student can ask faculty members to review a paper. The faculty member reads it with ESPA's latest evaluation and writes their own score, verdict and comments. A bell tells faculty when they're asked, and tells the student when a review arrives.

![The faculty review page: ESPA's evaluation on the left, the review form on the right](thesis/screenshots/18_faculty_review_page.png)

The student then sees the faculty score next to ESPA's estimate.

![The student's dashboard with a new review notification, showing the faculty score of 80 beside ESPA's estimate of 85](thesis/screenshots/20_student_notifications.png)

## Admins see everything

Admins create faculty and admin accounts, reset passwords, see every proposal with its evaluations and reviews, and import the list of past CCS research used for the duplicate checks.

<table>
  <tr>
    <td><img src="thesis/screenshots/10_admin_overview.png" alt="The admin overview: counts of users, proposals and past research, and proposals by verdict"></td>
    <td><img src="thesis/screenshots/12_admin_past_research.png" alt="The past research list with its CSV import"></td>
  </tr>
</table>

## It explains its own score

A public **How it works** page walks anyone, from students to panelists, through how ESPA turns a paper into a score, step by step.

![The How it works page, showing the path from concept paper to result](thesis/screenshots/04_how_it_works.png)

---

## Private by design

ESPA runs on one computer. The AI model, Qwen 3.5 9B, runs locally through [Ollama](https://ollama.com); no paper is sent to an online AI service. Other devices on the same network only need a web browser.

## Read the score as a guide

ESPA's score is an estimate, not the panel's decision. The AI scores more strictly than the panel, so ESPA adjusts its score using past panel results, and that adjustment has not been validated. The weaknesses, quotes and improvement plan are the most useful part. [HOW_IT_WORKS.md](HOW_IT_WORKS.md) explains how the score is made and how well it matches the panel.

## Learn more

| Document | For |
|---|---|
| [GETTING_STARTED.md](GETTING_STARTED.md) | Setting ESPA up on a laptop, step by step, in plain language |
| [HOW_IT_WORKS.md](HOW_IT_WORKS.md) | How ESPA scores a paper, how the chat works, and how good the scores are |
| [DEVELOPMENT.md](DEVELOPMENT.md) | Requirements, install, running, data, research scripts and tests |
| [docs/architecture.md](docs/architecture.md) | How ESPA is built |
| [prompts/](prompts/) | Exactly what ESPA asks the AI, as plain text |
