---
title: "The Scientist: the human-AI translator on a GAIA Scrum team"
seoTitle: "The Scientist: a human-AI translator for GAIA Scrum teams"
date: 2026-12-24
slug: the-scientist-human-ai-translator
categories: ["AI-native development"]
tags: ["GAIA Scrum", "Scientist role", "AI adoption"]
---

Most teams that adopt AI end up with nobody responsible for how it fits. Someone owns the process, someone owns the code, and the AI arrives as a tool that each person uses in their own way. It works until the output outruns the standards that were supposed to hold it.

[GAIA Scrum](/gaia-scrum) gives that problem to a person. I call the role the Scientist, and I define it this way:

> The scientist role is taking on the challenge of merging AI with human workflows. The accelerated output of AI leaves an equivalent mess behind. [...] The Scientist identifies the issues that cause the most friction and either adds AI, or enhances existing AI.

**[SEAN: Why "Scientist"? Was it your own training, or a reaction to something you saw? Two sentences in your words would open this better than anything I can write.]**

## Friction first, then data

The work starts with a complaint. In the retrospective, the team names the friction that hurts most. The people doing the work feel it before any dashboard shows it.

Then the Scientist checks. A complaint is evidence, but it is not yet a diagnosis. The loudest problem may not be the costliest, and the obvious cause may not be the cause. So nothing changes until the Scientist has confirmed the friction with data.

The order matters. Start from the data alone and you optimize what is easy to count. Start from the complaint alone and you fix whatever was said last.

## The team picks what. The Scientist picks how

The team decides which problem gets fixed. The Scientist alone decides how the fix works: a tool, a different model, a guardrail, or no AI at all.

"No AI at all" has to be a real option. A Scientist who always answers "more AI" is a salesperson. Sometimes the fix is to take a step out, to write a rule down, or to let two people talk.

**[SEAN: Have you ever picked "no AI"? What was the problem, in general terms? One example here would prove the point.]**

## One example

The team reported friction with our agent harness: the setup of rules, checks and commands that our coding agents work inside.

I had felt it in my own work with the harness. Feeling a problem yourself is a reason to believe it, and also a reason to check, because you are no longer a neutral judge. The GitHub data agreed. Fewer pull requests were being opened and fewer issues were being closed.

We reviewed the harness and changed it to fit the way people work. One change was to its verify step, which an agent runs to check its work. It now runs only the test suites a change touched, not all of them.

**[SEAN: Please confirm that last sentence. Your note read "The /verify does need to run all test suites. Only those that were touched", and I took it to mean "does not need".]**

**[SEAN: What happened afterwards? Did pull requests and closed issues recover, over how long, and did anything break that the full test run would have caught? The story has no ending without this.]**

Two things about that example are worth spelling out.

First, a dip in pull requests proves little by itself. It could be a holiday, a hard feature, or work that came in larger pieces. It counted because it lined up with what the team had already said and with what I had seen. Three weak signals that could each be wrong for different reasons are worth more together than one strong-looking chart.

Second, the fix has a cost. Running fewer tests is faster, and it can miss a failure in a suite that nobody thought the change touched. The usual answer is to run the short check while working and the full set before anything merges. A Scientist should be able to say what a fix gives up, and where that risk gets caught instead.

**[SEAN: Does the full test suite still run before a merge? If so, say it here. If not, this paragraph needs to change.]**

## How the role differs from its neighbors

| Role | Guards | Asks |
|---|---|---|
| Scrum Master | the process | Is the team able to work the way it agreed to? |
| Tech lead | the code | Is this built well, and will it last? |
| Scientist | the seam where AI output meets human work and standards | Is the AI helping the people here, and how do we know? |

One person can hold more than one of these on a small team. The questions should still be asked separately, because they pull against each other. A harness can be good code and a clean process, and still be something people work around.

**[SEAN: Do you hold the Scientist role alone at the moment, and alongside which others? Could someone who is not a data scientist do it?]**

## Translator is the job

I also describe the Scientist as a human-AI translator. The translation runs both ways.

Toward the AI, it means turning what people know into something an agent can use: the standard nobody wrote down, the reason a decision went the way it did, the thing everyone on the team knows not to touch.

Toward the people, it means turning what the AI did into something they can judge: what it changed, what it assumed, and what it did not check. If the only honest answer to "why did it do that?" is a shrug, the work is not finished.

That is what the team means by scientists, not magicians.

## Where I would start

If your team uses AI and has no one in this role, try it for one sprint. Ask for the worst friction in the retrospective. Before touching anything, write down what you would expect to see in the data if the complaint is right, then look. Pick one fix, and decide in advance what result would make you undo it.

That last step is the one people skip. Without it, every change looks like an improvement.

**[SEAN: Is "decide in advance what would make you undo it" something you do, or something you would like to do? I added it because it fits how you judge underwriting rules. Cut it if it is not yours.]**
