---
title: "Guards for AI Agents"
subtitle: "Spending caps and prompt-injection defenses, open source"
slug: agent-guards
order: 2
skills: ["Python", "LangChain", "AI Safety", "Open Source", "PyPI"]
link: "https://github.com/seanbearden/avatar-framework"
cta: "See the code"
image: /images/projects/agent-guards.webp
---

An agent that can spend money and act on what it reads needs limits that do not depend on the model behaving. These guards came out of [my own AI agent](/avatar), and they plug into any agent built with LangChain:

- **SpendCap** stops a model call before it is made if it could go over a limit in dollars, per run, day or month.
- **HoldTools** holds an action, such as an email, unless the user named who it goes to.
- **FenceTools** and **CleanTools** deal with orders planted in the web pages and files an agent reads.

The project's page reports how well the defenses held up in a benchmark, including where they fall short.

Install it with `pip install "avatar-framework[agents]"`. The package is [on PyPI](https://pypi.org/project/avatar-framework/).
