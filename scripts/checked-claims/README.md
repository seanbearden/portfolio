# Checked claims

The scripts behind the post "Four Published Results, Checked Again" (`content/blog/`). Each reruns one
published result from its author's own code or data. They are not part of the site image.

```bash
pip install numpy pandas scipy scikit-learn
git clone https://github.com/Tahmid-Mahmud-Fahim/esp32-based-presence-and-motion-detection-using-wifi-csi wifi
git clone https://github.com/tweedge/smalltalk
python spy_sharpe.py                      # needs no data: works from the published figures
python wifi_presence.py wifi out          # about 5 minutes
python monitor_zeros.py o3.json o3        # downloads about 320 transcripts from Hugging Face
python monitor_zeros.py gemini.json gemini-2.5-pro-preview-03-25
python smalltalk_repeats.py smalltalk
```

| Script | Source | Version checked |
|---|---|---|
| `spy_sharpe.py` | PazSheimy/spy-intraday-momentum-oos | 32fd5a3 |
| `wifi_presence.py` | Tahmid-Mahmud-Fahim/esp32-based-presence-and-motion-detection-using-wifi-csi | adc39ac |
| `monitor_zeros.py` | scaleapi/mrt, data ScaleAI/mrt (CC BY-NC 4.0, not copied here) | 3535620, data bc636d0 |
| `smalltalk_repeats.py` | tweedge/smalltalk | 00b86b2 |

Not checked: the SPY backtest itself (its price data is licensed), the Wi-Fi project's live calibration,
and smalltalk's speed on new requests on a Jetson.

Corrected on 2026-12-28: `smalltalk_repeats.py` compared first passes for one improvement only, and the post
generalised from it. It now does three. The author's own table covers all ten
(`docs/PERFORMANCE.md` in tweedge/smalltalk).
