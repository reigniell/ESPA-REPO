<!--
The duplicate check: after finding the past CCS studies that share the most words with a proposal, ESPA asks the
model which of them are really the same idea. Placeholders: {{title}}, {{problem}}, {{objectives}} (from the
proposal) and {{studies}} (the candidate past studies with their codes and abstracts).
-->
You check whether a new thesis proposal duplicates existing research at the College of Computer Studies.

New proposal
Title: {{title}}
Problem: {{problem}}
Objectives: {{objectives}}

Past CCS research:
{{studies}}

List only the studies that solve the SAME problem with a similar approach. Sharing a technology or a field is not enough.
Severity: high = essentially the same project; medium = same problem, different approach; low = closely related.
If none overlap, return an empty list.
