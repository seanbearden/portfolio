---
title: "Judge an underwriting rule on matured cohorts, and set the threshold first"
seoTitle: "Judging an underwriting rule on matured cohorts"
date: 2026-12-24
slug: judge-underwriting-rules-on-matured-cohorts
categories: ["Decision science"]
tags: ["Underwriting", "Cohort analysis", "Statistics"]
---

A lender changes an underwriting rule. Four months later the new loans are defaulting at about half the rate of the old ones, and the difference is far too large to be chance. Should the lender keep the rule?

In the example below, the answer is no. The rule is worse. It takes until month 10 for the data to show it, and the most convincing evidence in its favor comes earliest.

Everything here uses synthetic data. A [short script](https://github.com/seanbearden/portfolio/blob/main/scripts/synth/f09_cohorts.py) generates the loans, so I know the true answer and can check whether a method finds it. None of it is any lender's data or results.

**[SEAN: One sentence on why you care about this. Have you seen a rule judged too early? General terms only, given the employer boundary.]**

## The setup

A cohort is all the loans booked in one month. "Months on book" is the cohort's age. For each cohort, track the share of loans that have defaulted by each age.

The example has 36 monthly cohorts. The first 12 were booked under a baseline policy and the next 24 under a rule change. Pooling the cohorts that have reached each age gives this:

| Months on book | Baseline | Rule change | Rule-change cohorts old enough |
|---:|---:|---:|---:|
| 4 | 5.4% | 2.8% | 21 |
| 6 | 7.4% | 5.3% | 19 |
| 9 | 9.4% | 9.0% | 16 |
| 10 | 10.0% | 10.0% | 15 |
| 12 | 10.7% | 12.0% | 13 |
| 18 | 11.7% | 15.0% | 7 |

*[Figure F9 goes here: cohort maturation, with the age slider.]*

At month 4 the rule looks like a triumph. At month 18 it is clearly worse. No loan changed its behavior along the way. The loans the rule let in tend to default later, and more of them default in the end.

## Why more data does not save you

The obvious defense is a significance test. It makes things worse. At month 4 the difference between the two rates is about 11 standard errors, in favor of the rule that is worse.

A significance test answers one question: could this gap be noise? Here the gap at month 4 is real. These loans really have defaulted less *so far*. The mistake is in taking the default rate at month 4 as a stand-in for the lifetime default rate. That is bias, not noise, and more loans only make the wrong answer more precise.

## When is an early read safe?

It helps to split the curve into two parts. Write the share of a policy's loans that have defaulted by age *t* as

```text
F(t) = L × G(t)
```

where L is the lifetime default rate, and G(t) is the fraction of those eventual defaults that have happened by age *t*. L is how much goes bad. G is how soon. G rises from 0 to 1 as the cohort ages.

Take the ratio of the new rule to the baseline:

```text
F_new(t) / F_base(t) = (L_new / L_base) × (G_new(t) / G_base(t))
```

We want the first factor. We observe the product. If the two policies have the same timing, the second factor is 1 at every age, and an early read gives the right ratio, though a noisy one. If the timing differs, the early read mixes the two together.

Suppose the new rule is worse, so L_new > L_base. The early read still points the wrong way whenever

```text
G_new(t) / G_base(t) < L_base / L_new
```

In the example, the lifetime rates are 12% for the baseline and 16% for the rule, so the threshold is 0.75. The timing ratio is 0.38 at month 4, 0.70 at month 9 and 0.75 at month 10. That is why the curves cross at month 10. By month 18 it is 0.97, and the comparison is nearly clean.

So an early read is safe when you have good reason to believe the timing did not change. That is a claim about borrowers, and a rule change is exactly the kind of thing that breaks it. A new rule admits different people. Those people may well fail on a different schedule.

## Choosing the age

How old is old enough? Use the past. Take cohorts that have finished, or nearly finished, and ask at what age the ranking of old policies stopped changing. That age is the least you should wait.

There is a cost to waiting, and it is real. In the table, 21 rule-change cohorts are old enough to read at month 4, and only 7 at month 18. While you wait, you keep booking loans under a rule you have not judged. Three things help:

- **Limit the exposure.** Send only part of the volume through the new rule until the verdict is in.
- **Use an early warning only as a warning.** Early payment trouble can justify stopping a rule. It should not justify keeping one. If early defaults are higher than the baseline's, waiting is unlikely to be kind to the rule, although timing can mislead in that direction too.
- **Compare at equal age.** Never set a young cohort's total against an old cohort's total. Count only the cohorts that have reached the age in question.

## Set the threshold before the test

The second half of the method costs nothing and is harder to do. Before the first loan is booked, write down:

1. **The measure.** For example, cumulative default rate by dollars or by loans, with "default" defined.
2. **The age.** The month at which you will judge, and how many cohorts must have reached it.
3. **The threshold.** The result that keeps the rule, and the result that ends it.
4. **The early stop.** What would end the test before then, for harm only.
5. **The owner.** Who makes the call.

The threshold should come from money, not from a significance level. If a performing loan earns a margin of *m* and a defaulted loan loses *d*, a group of loans breaks even at the default rate *p* where

```text
(1 − p) × m = p × d, so p = m / (m + d)
```

With an invented margin of $150 and an invented loss of $850, that is 15%. A rule that raises defaults and still lands well under break-even may be worth keeping for its volume. A rule that lowers defaults may not be, if it turns away too many good loans. This is a simple version. It ignores when the money arrives, partial recoveries and the cost of acquiring the loan, and a real threshold should include them.

Why write it down first? Because you will look at the data every month, and each look is another chance to stop at a flattering moment. I simulated two *identical* policies and compared them once a month for 18 months, with the usual 5% significance test. Judged once, at month 18, the test raised a false alarm 5% of the time, as designed. Judged by "stop when any month looks significant", it raised one 20% of the time. The policies had not changed. Only the freedom to choose the month had.

A threshold written down beforehand takes that freedom away. It also changes the meeting. Nobody has to argue about whether 12% is good, because that was settled before anyone had a favorite.

**[SEAN: Do you set thresholds before the test in your own work? The plan says so and your role description says rules are "validated on matured cohorts", but no source states the threshold part. If yes, say who agrees to them and how they are recorded.]**

## What this still does not prove

The example compares loans booked before a change with loans booked after it. Even at full maturity, that comparison carries everything else that changed between the two periods: the economy, the marketing, the mix of applicants, the way collections worked. Matured cohorts fix the timing problem. They do not turn a before-and-after comparison into an experiment.

To get closer, run both rules at the same time and assign applicants to them at random. In lending that design needs a compliance review before it starts, because applicants with the same profile will get different answers.

One more caution about the arithmetic. The "11 standard errors" above treats every loan as an independent draw, which is true of my synthetic loans. Real loans from the same month share an economy and fail together, so the honest unit is closer to the cohort than to the loan, and real standard errors are wider.

**[SEAN: Do you run champion/challenger splits, or before-and-after with cohorts? The ledger says you design "controlled pilots for underwriting". Can that be said here in general terms?]**

## The short version

- Compare policies at the same age, and only with cohorts that have reached it.
- Pick an age at which old policies stopped changing rank.
- A significant early result can be significantly wrong.
- Write the measure, the age and the threshold down before the first loan is booked.

The [script that computes every number here](https://github.com/seanbearden/portfolio/blob/main/scripts/synth/f09_checks.py) is in this site's repository.
