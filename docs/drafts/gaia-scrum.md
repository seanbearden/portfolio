---
title: "GAIA Scrum: agile for teams of people and AI agents"
seoTitle: "GAIA Scrum: agile for teams of people and AI agents"
date: 2026-12-24
slug: gaia-scrum-agile-for-people-and-ai-agents
categories: ["AI-native development"]
tags: ["GAIA Scrum", "Scrum", "AI agents"]
---

Give a development team AI coding agents and it will produce more. That part is easy. What happens next is harder: the faster output leaves an equal mess behind it. Output outpaces standards, and the product gets worse while the numbers look better.

I created GAIA Scrum to deal with that. The name stands for Generative AI Augmented, and it is also the Earth, because the framework thinks about software the way a farmer thinks about a field: what you grow depends on what you plant and tend. I brought it to Bayview Solutions, where the development team adopted it.

**[SEAN: What was the moment you decided Scrum needed changing? One concrete day or incident, with nothing confidential in it. This paragraph is where a reader decides whether you have lived this.]**

## The slow part moved

Scrum gives a team a rhythm: plan a sprint, meet every day, review the result, then look back at how the work went. That rhythm was designed for building at human speed. If a feature takes most of a sprint to write, a question that waits until tomorrow's meeting costs little, because there is plenty of building left to do in the meantime.

Agents change that. When a first version of the code arrives in an afternoon, the time goes somewhere else: to the person waiting for a decision, the person hunting for an answer someone gave last week, and the person with a stack of changes to review. Each of them is stopped, and a faster coding tool helps none of them.

A little queueing theory shows how sharp this gets. Suppose one reviewer can handle 10 changes a day, and changes arrive at random at an average of 6 a day. In the simplest model of a queue (random arrivals, random service times, one server), the average time a change spends waiting and being reviewed is

```text
W = 1 / (μ − λ)
```

where μ is how many the reviewer can handle per day and λ is how many arrive. With μ = 10 and λ = 6, that is a quarter of a day. Now let agents raise the output by half, so λ = 9. The wait becomes a full day. Output went up 50%, and the wait went up fourfold. At λ = 10 it has no limit at all.

Those numbers are made up for illustration. The shape is not: near capacity, a small increase in what arrives causes a large increase in waiting. The same holds when the queue is made of decisions instead of code.

So the useful question is no longer "how do we build faster?" It is "what are people waiting on, and which part of that can AI prepare?"

## What stays, and what goes

GAIA Scrum keeps the sprint's rhythm and drops its scope commitment.

The rhythm stays because people need it. Planning opens each cycle, a review and a retrospective close it, and stakeholders see working software every time. I recommend a one-week cycle for a team moving fast on several products, because context goes stale quickly at this speed. Two weeks suits a team with fewer products.

The commitment goes because a fixed list of work, agreed two weeks ahead, does not survive contact with agents. In its place are dates agreed with the stakeholders on which they start relying on something real: a launch, a cutover, a pilot. The framework calls such a date a harvest. When something new comes up that would push out promised work, it is put to the stakeholders as a trade. They name what moves out, or they move the date knowing the cost.

## The farm

The farm is how I explain the rest.

- **The Sun** is the stakeholders. Without them nothing grows, and the farm serves the Sun.
- **The Seedkeeper** is the product owner, who plans what gets planted and holds the canopy that keeps the sunlight at a level the crop can take.
- **The Stewards** are the developers. They review, test and make the judgment calls.
- **The Farmers** are the AI coding agents. They do the plowing.
- **The Weatherkeeper** is AI monitoring. It watches day and night and sorts the bugs by how bad they are.
- **The Scientist** merges AI with the way people work. More on that below.

The soil is everything an agent reads: documentation, tests, the reasons behind old decisions. Rich soil gives good output, and poor soil gives poor output whatever model you use.

The picture earns its keep when something goes wrong. A lead stakeholder who gets too involved is a Sun too close to the farm, and it scorches the crop. When that goes on, the framework calls it an Endless Summer: the product keeps growing while its tests and documentation go untended. That can be a fair choice, as long as the stakeholder makes it knowing the cost. Someone who comes down from the Sun to work the field themselves is an alien, and what they leave behind is a crop circle. The team looks at it and says, "What is this? I didn't build this, and it makes no sense to me."

There is a [playable version of the farm](/gaia-scrum) on this site. In daily work we use plain words. When a service is failing at 2 in the morning, nobody should be talking about precipitation.

## What changes

**Decisions come first.** Before the daily meeting, AI organizes yesterday's activity, the open questions, and the decisions that need a lead. The meeting opens with the decisions. Status is already written down, so nobody spends the meeting reciting it. For a team spread over time zones, the written brief does most of this work, and a short meeting is an addition to it.

**Answers live where the work is.** A decision made in a meeting is filed on the task it concerns, in the one record the whole team reads. Nobody has to find the person who was in the room. This matters twice over with agents, because an agent was never in the room. If the answer is not in the record, the agent does not have it.

**A question does not stop the day.** Someone blocked on a decision writes down the question, the options, and the option they recommend. Then they move to the next task. Leads answer the queue in a short dedicated session each day. Writing down a recommendation does two things: the lead can often just say yes, and the person asking has already done the thinking. Questions only a stakeholder can answer are written down the same way, and then asked in a meeting. We tried sending them in writing. It did not last, because a stream of written questions reads as homework.

**People say no to AI.** AI has no shortage of ideas. The team is responsible for the work that was asked for, and people are expected to question what AI produces and to reject what nobody requested. An unrequested feature still has to be reviewed, tested and maintained by someone.

**[SEAN: Which of these four met the most resistance, and what changed people's minds?]**

## A week

**Planning.** The product owner, the Scientist and the developers set priorities. Every decision a developer brings is settled in the room, or sent to the person who can settle it, with a date.

**Every day.** AI writes the brief: what shipped, what broke, what needs a person. Developers open and close their day with a short written record.

**Mid-cycle.** The product owner and the Scientist sit down together and turn what the stakeholders said into work an agent can carry out. This session is called the Conveyor. When it is skipped, the same translation happens live in every other meeting.

**Review.** The stakeholders see the product working, and the developers present their own work. AI drafts what was said into rulings and new work, and a person checks the draft against the recording before it counts.

**Retrospective.** The team, without the stakeholders, looks at how the work went and names its friction.

The pattern repeats: AI prepares, people decide, AI files, and a person checks the filing.

## Who may do what

Agents do real work on a GAIA Scrum team. They write code, open pull requests, and do a first pass at review. Some things are out of their reach. An agent's pull request lands as a draft, and a person merges it. Agents do not deploy or release. They do not hold secrets beyond their own limited credentials, and they see production data only through read-only logs.

The line falls there because those actions are hard to take back. A bad draft costs a few minutes of reading. A bad deletion can cost a great deal more. When a mistake is cheap to undo, let the agent move. When it is not, a person signs.

A rule like that should not depend on an agent remembering it. Where a rule can be enforced by the tools, enforce it there. This site works that way: agents open the pull requests, automated checks run, and I approve every merge and every release. The [rules the agents follow](https://github.com/seanbearden/portfolio/blob/main/AGENTS.md) are public.

**[SEAN: The site's decision-rights figure also says agents never delete anything. Version 2.3 does not list deletion. Should it be added to the framework, or taken out of the figure?]**

## The Scientist

The Scientist finds the issues that cause the most friction, and either adds AI or improves the AI already there. In Scrum terms, one person holds the accountability of both the Scrum Master and a tech lead, and guards the seam where AI output meets human work and standards. AI monitoring takes the Scrum Master's routine work: watching the flow, spotting what is stuck, keeping everyone informed. It detects a problem. A person removes it.

The team has a phrase that goes with it: scientists, not magicians. A magician makes something happen without explaining how. A scientist examines the process, tests the result, and knows what the evidence supports. That is expected of everyone who uses AI on the team, not only of the person with the title. I wrote about the role separately in [The Scientist](/blog/the-scientist-human-ai-translator).

## The rules around the edges

- No customer information goes into any AI tool.
- AI training is mandatory, and each course ends with a short written reflection.
- People set up their AI tools the way that suits them, inside limits that are reviewed when they join and again every quarter.
- When someone finds a better way, they write it up and the rest of the team borrows it.

None of these is clever. They are here because speed makes it easy to skip them.

## What I can't claim

GAIA Scrum is a field report from one team, with a record that is months long, not years. The ideas may travel. The evidence so far does not prove that they do.

It has also not been tested in a controlled experiment. There is no matched team doing the same work without it, so I can't tell you how much of any improvement belongs to the framework, how much to better models, and how much to a team that was paying close attention because something was new.

So [the framework document](/gaia-scrum/framework) marks its rules by how far practice supports them: practiced, practiced in part, designed, or proposed. Some of the marks are uncomfortable. Agreeing harvest dates is designed, not yet proven, and no product has yet been through a full harvest review. No period set aside for paying down technical debt, which the framework calls fallow, is on record. The trade rule for new requests is untested; it replaced a rule that did not hold. And every ceremony leans on one Scientist, which is a bus factor of one.

I would rather publish the marks than hide them. A framework that cannot say which of its rules have been tried is asking to be believed.

**[SEAN: Is there one result you are willing to state, with a source, even a rough one? If not, this section stands as it is.]**

## If you want to try it

Start by looking at the soil. Pick three recent pieces of work that AI implemented. Were the results good? If not, was the request too vague, was there too little for the agent to read, or were the patterns unclear? Then look at last month's bugs and see where they cluster.

That takes no new tool, and it tells you whether your next step is more AI or better documentation. After that, decide who your Scientist is. On a small team it may be your most senior developer. What matters is that somebody owns the gap between what the team wants to build and how AI will build it.

**[SEAN: This is version 2.3's own first step. An earlier draft suggested starting with the question queue instead. Which would you tell a friend to do first?]**

A public account of GAIA Scrum in practice is [AI Made Our Team Faster. Aligning Our People Is What Made It Count.](https://www.linkedin.com/pulse/ai-made-our-team-faster-aligning-people-what-count-vlxre/), which I wrote and Bayview Solutions published.
