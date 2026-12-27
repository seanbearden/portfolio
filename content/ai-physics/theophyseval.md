---
title: "Agents ace short theory problems and still struggle to reproduce whole papers"
slug: theophyseval
date: 2026-10-09
added: 2026-12-27
check: program
checked: "TheoPhysEval compares each final answer with the experts' own. PRL-Bench scores the steps of each reproduction against a rubric."
limits: "Accuracy barely moved when agents lost web access, which the TheoPhysEval authors read as a sign that models have memorized much of the literature."
sources:
  - title: "TheoPhysEval (abstract)"
    url: https://arxiv.org/abs/2610.16733
    read: 2026-12-27
  - title: "PhysMaster and PRL-Bench (abstract)"
    url: https://arxiv.org/abs/2512.19799
    read: 2026-12-27
---

On 50 unpublished research-level problems with definite answers, the best agent got 49 right at under $3 each. On PRL-Bench, which asks agents to reproduce work from 100 Physical Review Letters papers, the best overall score is 51 out of 100. The two are not in conflict. One tests a calculation someone has already framed; the other tests a long piece of work.
