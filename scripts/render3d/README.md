# 3D videa cviků
Postava je sestavená z dat MakeHuman (síť, kostra, váhy, tvary; licence CC0) a renderovaná v Blenderu (Cycles).
1. `git clone https://github.com/makehumancommunity/makehuman` a nastavit `export MAKEHUMAN=<cesta>/makehuman R3D=<pracovní složka>`
2. `pip install bpy numpy scipy pillow`, potom `python3 human.py` (vytvoří `human.npz`)
3. `python3 render.py 0 1` vyrenderuje všechna videa, `python3 render.py 0 1 plank,pushup` jen vybraná
Pózy a pohyby jsou v `poses.py`, náhled klíčových poloh udělá `sheet.py`, kontrolu skoků v pohybu `jump.py`.
Bez `R3D` se výstupy ukládají vedle skriptů.

Program Síla pro ženy: `export HUMAN=f`, pak stejný postup (`human.py`, `render.py`). Pózy a stroje jsou v `gym_poses.py`, úvodní obrázek dělá `hero_gym.py`, výstupy jsou v `out_f/` a patří do `docs/videos/g/`.
