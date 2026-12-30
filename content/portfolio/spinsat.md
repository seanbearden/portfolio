---
title: "SpinSAT"
subtitle: "A logic puzzle solver that runs on physics"
slug: spinsat
order: 3
skills: ["Rust", "Dynamical Systems", "Memcomputing", "Open Source"]
link: "https://github.com/seanbearden/SpinSAT"
cta: "See the code"
image: /images/projects/spinsat.webp
---

Boolean satisfiability asks whether a long list of true-or-false conditions can all hold at once. Most solvers search through assignments. SpinSAT turns the problem into a system of differential equations and follows it until every condition is met.

It grew out of [my Ph.D. research](/portfolio/publication-efficient-solution-of-boolean-satisfiability-problems-with-digital-memcomputing) on digital memcomputing machines. I am rebuilding the idea in Rust and aiming it at the International SAT Competition in 2027.

In the picture, each line is one variable in a small problem, moving from a random start to a solution. You can [run one yourself in the lab](/lab#physics), and SpinSAT's results are on its [benchmark dashboard](https://seanbearden.github.io/SpinSAT/).
