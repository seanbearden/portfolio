---
title: "GAIA Scrum: agile for teams of people and AI agents"
seoTitle: "GAIA Scrum: agile for teams of people and AI agents"
date: 2026-12-24
slug: gaia-scrum-agile-for-people-and-ai-agents
categories: ["AI-native development"]
tags: ["GAIA Scrum", "Scrum", "AI agents"]
---

Give a development team AI coding agents and it will produce more. That part is easy. What happens next is harder: the faster output leaves an equal mess behind it. Output outpaces standards, and the product gets worse while the numbers look better.

I created GAIA Scrum to deal with that. GAIA stands for Generative AI Augmented. It is ordinary Scrum, with generative AI doing the preparation and the paperwork, and with clear rules about what people decide. I brought it to Bayview Solutions, where the development team adopted it.

**[SEAN: What was the moment you decided Scrum needed changing? One concrete day or incident, with nothing confidential in it. This paragraph is where a reader decides whether you have lived this.]**

## The slow part moved

Scrum gives a team a rhythm: plan a sprint, meet every day, review the result, then look back at how the work went. That rhythm suits a world where building is slow. If a feature takes most of a sprint to write, a question that waits until tomorrow's meeting costs little, because there is plenty of building left to do in the meantime.

Agents change that. When a first version of the code arrives in an afternoon, the time goes somewhere else: to the person waiting for a decision, the person hunting for an answer someone gave last week, and the person with a stack of changes to review. Each of them is stopped, and a faster coding tool helps none of them.

A little queueing theory shows how sharp this gets. Suppose one reviewer can handle 10 changes a day, and changes arrive at random at an average of 6 a day. In the simplest model of a queue (random arrivals, random service times, one server), the average time a change spends waiting and being reviewed is

```text
W = 1 / (μ − λ)
```

where μ is how many the reviewer can handle per day and λ is how many arrive. With μ = 10 and λ = 6, that is a quarter of a day. Now let agents raise the output by half, so λ = 9. The wait becomes a full day. Output went up 50%, and the wait went up fourfold. At λ = 10 it has no limit at all.

Those numbers are made up for illustration. The shape is not: near capacity, a small increase in what arrives causes a large increase in waiting. The same holds when the queue is made of decisions instead of code.

So the useful question is no longer "how do we build faster?" It is "what are people waiting on, and which part of that can AI prepare?"

## What stays

Most of Scrum stays. The events are the ones Scrum already has. So do the product owner, the Scrum Master and the people who build. A team that knows Scrum already knows most of this.

**[SEAN: Did anything from Scrum get dropped or shortened on purpose? For example estimation, story points, the length of the daily meeting, the length of the sprint.]**

## What changes

**Decisions come first.** Before the daily meeting, AI organizes yesterday's activity, the open questions, and the decisions that need a lead. The meeting opens with the decisions. Status is already written down, so nobody spends the meeting reciting it.

**Answers live where the work is.** A decision made in a meeting is filed on the task it concerns, in the one record the whole team reads. Nobody has to find the person who was in the room. This matters twice over with agents, because an agent was never in the room. If the answer is not in the record, the agent does not have it.

**A question does not stop the day.** Someone blocked on a decision writes down the question, the options, and the option they recommend. Then they move to the next task. Leads answer the queue in a short dedicated session each day. Writing down a recommendation does two things: the lead can often just say yes, and the person asking has already done the thinking.

**People say no to AI.** AI has no shortage of ideas. The team is responsible for the work that was asked for, and people are expected to question what AI produces and to reject what nobody requested. An unrequested feature still has to be reviewed, tested and maintained by someone.

**[SEAN: Which of these four met the most resistance, and what changed people's minds?]**

## A week

**Planning.** AI prepares a digest of the backlog and a few options for the sprint goal. The product owner and the team choose the goal and pull the work.

**Every day.** AI prepares the agenda. People make the decisions. AI files each one on its task.

**Mid-week.** The team looks at how much review is piling up on each person, and decides what goes to agents and what stays with people.

**Review.** AI drafts the demo notes from the work that was merged. The product owner and stakeholders accept or reject it, and a named person decides whether it ships.

**Retrospective.** The team names its worst friction. That item, with evidence, goes to the top of the next planning session.

The pattern is the same in every row. AI prepares, people decide, AI files. The [GAIA Scrum page](/gaia-scrum#week) has the interactive version.

**[SEAN: Only the daily meeting and the team naming its friction in the retrospective come from your own accounts. Planning, mid-week, review, and friction going to the top of planning were drafted for the site's figure, and you have not confirmed them. What actually happens in each, and is there a mid-week step at all?]**

## Who may do what

Agents do real work on a GAIA Scrum team. They write code and documents, draft tickets, and do a first pass at review. Some actions are never theirs: merging, deploying and deleting. Each of those has a named person who signs for it.

The line falls there because those actions are hard to take back. A bad draft costs a few minutes of reading. A bad deletion can cost a great deal more. When a mistake is cheap to undo, let the agent move. When it is not, a person signs.

A rule like that should not depend on an agent remembering it. Where a rule can be enforced by the tools, enforce it there. This site works that way: agents open the pull requests, automated checks run, and I approve every merge and every release. The [rules the agents follow](https://github.com/seanbearden/portfolio/blob/main/AGENTS.md) are public.

**[SEAN: Is "agents never merge, deploy or delete" the actual rule on the development team, or only on this site? If there are exceptions, name the kind.]**

## The one new role

GAIA Scrum adds one role: the Scientist. The Scientist finds the issues that cause the most friction, and either adds AI or improves the AI already there. A Scrum Master guards the process. A tech lead guards the code. The Scientist guards the seam where AI output meets human work and standards.

The team has a phrase that goes with it: scientists, not magicians. A magician makes something happen without explaining how. A scientist examines the process, tests the result, and knows what the evidence supports. That is expected of everyone who uses AI on the team, not only of the person with the title. I wrote about the role separately in [The Scientist](/blog/the-scientist-human-ai-translator).

## The rules around the edges

- No customer information goes into any AI tool.
- AI training is mandatory, and each course ends with a short written reflection.
- People set up their AI tools the way that suits them, inside limits that are reviewed when they join and again every quarter.
- When someone finds a better way, they write it up and the rest of the team borrows it.

None of these is clever. They are here because speed makes it easy to skip them.

## What I can't claim

GAIA Scrum has not been tested in a controlled experiment. There is no matched team doing the same work without it, so I can't tell you how much of any improvement belongs to the framework, how much to better models, and how much to a team that was paying close attention because something was new.

What I can say is narrower. It names where the time goes once building is fast, and it gives each of those places an owner.

**[SEAN: Is it right that there has been no controlled comparison? Is there one result you are willing to state, with a source, even a rough one? If not, this section stands as it is. Also: what is still not working?]**

## If you want to try it

Start with one change: the question queue. For one week, anyone who gets stuck writes the question, the options and a recommendation, then moves on, and one lead answers the queue at a set time each day. It needs no new tool and no permission. At the end of the week, read the queue. It is a list of what your team was waiting on, and that tells you where AI should go next.

**[SEAN: Is the question queue where you would tell someone to start? What should they expect to go wrong in week one?]**

A public account of GAIA Scrum in practice is [AI Made Our Team Faster. Aligning Our People Is What Made It Count.](https://www.linkedin.com/pulse/ai-made-our-team-faster-aligning-people-what-count-vlxre/), which I wrote and Bayview Solutions published.
