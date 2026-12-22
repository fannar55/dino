"""Carries the eyes of the owner's concept picture onto a character's own colour picture, and calms the relief on its eyeballs.

  python -I remake/tools/eye-from-concept.py <master.glb> <concept.png> <out folder>

<master.glb>   the character with uncompressed pictures (JPEG or PNG) and plain buffers, eyes found by the face pass (face.eyes)
<concept.png>  the owner's picture of the same character, facing left (design/<species>/...-tripo-v1.png)
Writes <species>-colour.png and <species>-normal.png, 1024x1024, 8 bit RGB, the same layout: only texels round the eyes differ.
Needs numpy and pillow. The picture's landmarks are in EYES below, read off the owner's picture by eye on a pixel grid.
"""
