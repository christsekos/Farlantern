# The edit, in frames at 60 a second. 144 beats a minute, so a beat is 25 frames and a bar is 100.
# Making the film (WORK is a scratch folder with 40 GB free): cut.py > cut.json, run.sh take, music.py $WORK/score.wav, comp.mjs film, then ffmpeg.
# Both the picture (comp.mjs) and the sound (music.py) are made from this list.   python cut.py > cut.json
import json
C = []  # shot, starts at, length, first frame used of the take
def cut(s, n, i=0, at=None):
    a = at if at is not None else (C[-1][1] + C[-1][2] if C else 0); C.append([s, a, n, i])
cut('c1', 175, 0); cut('c2', 75, 12); cut('c3', 100, 10); cut('c4', 75, 10); cut('c5b', 75, 5)
cut('d1', 100, 4); cut('d2', 50, 8); cut('d3', 250, 14)
for v in 'v_ice v_dune v_tid v_emb v_lum v_bar'.split(): cut(v, 50, 5)
cut('d4', 50, 10); cut('d5', 50, 4)
cut('l1', 50, 10); cut('l2', 50, 6); cut('l4', 50, 10); cut('l3', 50, 10); cut('l5', 100, 14); cut('l12', 50, 10); cut('l14', 50, 10)
for v in 'l13 l6 l7 l8 l10'.split(): cut(v, 25, 20)
cut('l11', 50, 12)
cut('r1', 75, 10); cut('r2', 100, 2); cut('r1b', 50, 24)
cut('q1', 100, 14); cut('q2', 50, 16); cut('q3', 50, 6)
for v in 'w_tid w_emb w_dune w_bar'.split(): cut(v, 25, 6)
cut('f1', 50, 8); cut('f3', 50, 0); cut('f2', 50, 0); cut('f10', 50, 6); cut('f4', 50, 18); cut('f7', 50, 12); cut('f6', 50, 2); cut('f9', 50, 8); cut('f5', 50, 22); cut('f8', 50, 20)
fast = [('f1', 46), ('f9', 48), ('f5b', 58), ('f3', 30), ('f6', 48), ('f2', 25), ('q2', 52), ('f10', 50), ('f7', 36), ('f8', 56), ('f4', 42), ('q1', 90)]
for k, (s, i) in enumerate(fast): cut(s, 12 + k % 2, i)
C[-1][2] += 5
cut('f11', 145, 0); cut('e1', 100, 10); cut('e2', 144, 0); cut('e3', 340, 0, 3500)
if __name__ == '__main__': print(json.dumps({'cuts': C, 'end': 3840}))
