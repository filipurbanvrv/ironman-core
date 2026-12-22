# 3D videa cviků
Postava je sestavená z dat MakeHuman (síť, kostra, váhy, tvary; licence CC0) a renderovaná v Blenderu (Cycles).
1. `git clone https://github.com/makehumancommunity/makehuman` a upravit cestu `D` v `human.py`
2. `pip install bpy numpy scipy pillow`, potom `python3 human.py` (vytvoří `human.npz`)
3. `python3 render.py 0 1` vyrenderuje všechna videa, `python3 render.py 0 1 plank,pushup` jen vybraná
Pózy a pohyby jsou v `poses.py`, náhled klíčových poloh udělá `sheet.py`, kontrolu skoků v pohybu `jump.py`.
Cesty ve skriptech počítají se složkou `/home/claude/r3d`.
