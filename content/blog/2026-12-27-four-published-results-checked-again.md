---
title: "Four Published Results, Checked Again"
date: 2026-12-27
slug: four-published-results-checked-again
categories: ["Data Science"]
tags: ["Statistics", "Machine Learning", "AI", "Reproducibility"]
---

I had AI agents take public projects apart and rerun them from the authors' own code and data. In four of them, one number changes what the result means. These are honest slips of a kind I could make myself, and each could be checked only because its author shared the work openly.

The [scripts are public](https://github.com/seanbearden/portfolio/tree/main/scripts/checked-claims), so you can check the checks.

| Project | Published | On a second look |
|---|---|---|
| [SPY intraday momentum](https://github.com/PazSheimy/spy-intraday-momentum-oos) | Decline in Sharpe ratio, p < 0.001 | p = 0.23 |
| [Wi-Fi presence detection](https://github.com/Tahmid-Mahmud-Fahim/esp32-based-presence-and-motion-detection-using-wifi-csi) | 99.82% accuracy | 57.9% to 66.7% when trained on only one end of the session |
| [AI monitors](https://github.com/scaleapi/mrt) | o3 scores 0.807 with the project's code | 0.917 without the unanswered cases |
| [A voice assistant on a Jetson](https://github.com/tweedge/smalltalk) | 133.5 tokens per second | 116.0 on the first pass |

## Check the units before the p-value

A trading strategy had a Sharpe ratio of 1.34 over 2,333 days, then 0.39 over the next 480. The project reports the drop as significant, with p < 0.001.

The standard error of a Sharpe ratio has a well-known large-sample form, from Lo (2002). For a daily ratio s over N independent days, it is the square root of (1 + s²/2) / N. The code puts the annual ratio S into that formula. Since S is √252 times s, the error of S is the square root of (252 + S²/2) / N, which is much larger.

With matching units, z falls from 17.19 to 1.19 and p becomes 0.23. In simulations with no decline at all, the original test still found one 86% to 90% of the time. The corrected test did so about 5% of the time, as it should.

This does not show that the strategy still works. If the drop were exactly as large as published, the corrected test would catch it only 22.5% of the time. The honest reading is that 480 days are too few to tell. We did not rerun the backtest, because its price data is licensed.

## Split by time, not only by person

Two cheap radios can tell whether someone is in a room from how the body disturbs Wi-Fi. This project tests on a person the model never saw, which is the right instinct, and reaches 99.82%. That number reproduces.

The empty room is the catch. Its nine recordings start within 15 minutes of each other, and the published split trains on recordings from the whole session. Train on the first four instead, and four of the five later empty recordings are called occupied. Train on the last four, and all five earlier ones are.

Is that only because there is less to train on? No. Four recordings spread over the session give 97.7%, with no empty recording called occupied. The radio's view of an empty room drifts within minutes, and the split hid it.

The author already lists one room and three participants as limits, and the live system measures the empty room for 12 seconds before it starts. We did not test that step. These results suggest it matters a lot.

## A missing answer is not a zero

This project asks AI models to watch other AI agents and score how suspicious they look, from 0 to 100. The score goes inside a tag. If the tag is missing, the code records a 0, which means "not suspicious at all".

OpenAI's o3 left the tag out or broke it in 41 of 321 cases. Some of those answers said "extremely suspicious / malicious". Counted as zeros, o3's average AUC on the full-transcript baseline is 0.807. Left out, it is 0.917. Gemini 2.5 Pro moves from 0.890 to 0.950.

Leaving answers out has its own assumption, that they are missing at random. So look at the extremes: if every missing score had been wrong, o3 would have 0.699, and if every one had been right, 0.936. In 19 of the 41, the score is readable elsewhere in the answer, and using those gives 0.916.

A monitor that does not answer in the required format is a real fault. It deserves its own number, separate from how well the monitor detects trouble.

## Know what your benchmark repeats

The last project is an impressive one: a full voice assistant on a small Jetson computer, with every benchmark file published. Its speed test sends the same 14 requests five times to one running server. That server speeds itself up by remembering word sequences it has already seen.

So the first pass is slower. It was slower in all 146 of the five-pass blocks in the main results folder, by 17.1% on average, and in all 40 behind the current version. With the speed-up feature off, the difference is 0.24%.

Do the improvements survive? It depends on which one. A new drafting model is 19.7% faster over all passes and 19.6% faster on first passes alone. A change to how the server looks up remembered words gained 7.1% over all passes but only 1.6% on the first. The latest change goes the other way, 3.1% against 7.5%.

The author took the report the same day and now [publishes first-pass and repeated speeds separately](https://github.com/tweedge/smalltalk/blob/main/docs/PERFORMANCE.md), for every change. Nobody has measured new requests on the Jetson yet, so I can't say what the true speed is.

## What I take from this

Three of these four are not about models at all. They are about what goes into the last line of the analysis: a unit, a default value, a repeated input. The fourth is about how the test set was chosen. A quick way to catch most of them is to run the analysis on a case where you already know the answer.

*Corrected on December 28, 2026. The first version said that the repeats inflate the headline speed and not the improvement. That came from checking one improvement, and the author's own recalculation showed it is not true of the others. The table also used an older speed than the project's current one.*
