"""Signature jutsu per Naruto character -> wiki page + image."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wiki
HERE = os.path.dirname(os.path.abspath(__file__))
SIG = {
 "Naruto Uzumaki": "Rasengan", "Sasuke Uchiha": "Chidori", "Sakura Haruno": "Cherry Blossom Impact",
 "Kakashi Hatake": "Lightning Cutter", "Itachi Uchiha": "Amaterasu", "Madara Uchiha": "Fire Release: Great Fire Annihilation",
 "Obito Uchiha": "Kamui", "Hinata Hyūga": "Gentle Step Twin Lion Fists", "Jiraiya": "Summoning: Toad Mouth Bind",
 "Shikamaru Nara": "Shadow Imitation Technique", "Neji Hyūga": "Eight Trigrams Palm Rotation",
 "Tobirama Senju": "Water Dragon Bullet Technique", "Hashirama Senju": "Sage Art Wood Release: True Several Thousand Hands",
 "Deidara": "Explosive Clay", "Gaara": "Sand Coffin", "Sasori": "Red Secret Technique: Performance of a Hundred Puppets",
 "Might Guy": "Night Guy", "Hidan": "Curse Technique: Death Controlling Possessed Blood", "Rock Lee": "Front Lotus",
 "Kushina Uzumaki": "Adamantine Sealing Chains", "Orochimaru": "Hidden Shadow Snake Hands", "Kurama": "Tailed Beast Ball",
 "Zabuza Momochi": "Water Prison Technique", "Nagato": "Almighty Push", "Kaguya Ōtsutsuki": "All-Killing Ash Bones",
 "Tsunade": "Strength of a Hundred Technique", "Haku": "Demonic Mirroring Ice Crystals", "Tenten": "Twin Rising Dragons",
 "Yamato": "Wood Release: Four-Pillar House Technique", "Kisame Hoshigaki": "Water Release: Great Shark Bullet Technique", "Konan": "Dance of the Shikigami",
 "Temari": "Wind Release: Great Sickle Weasel Technique", "Sai": "Super Beast Imitating Drawing", "Killer B": "Lariat",
 "Hiruzen Sarutobi": "Dead Demon Consuming Seal", "Kiba Inuzuka": "Fang Passing Fang", "Kakuzu": "Earth Grudge Fear",
 "Ino Yamanaka": "Mind Body Switch Technique", "Kankurō": "Puppet Technique", "Kabuto Yakushi": "Chakra Scalpel",
 "Mei Terumi": "Lava Release: Melting Apparition Technique", "Shino Aburame": "Parasitic Destruction Insect Technique", "Suigetsu Hōzuki": "Hydrification Technique",
 "Asuma Sarutobi": "Ash Pile Burning", "Tayuya": "Demonic Flute: Phantom Sound Chains", "Karin": "Kagura Mind's Eye",
 "Danzō Shimura": "Izanagi", "Chōji Akimichi": "Human Bullet Tank", "Kimimaro": "Dance of the Seedling Fern",
 "Shisui Uchiha": "Kotoamatsukami", "Kurenai Yūhi": "Demonic Illusion: Tree Binding Death",
 "A (Fourth Raikage)": "Lightning Release Armour", "Ōnoki": "Dust Release: Detachment of the Primitive World Technique",
 "Shizune": "Poison Mist", "Anko Mitarashi": "Twin Snakes Mutual Death Technique", "Hagoromo Ōtsutsuki": "Creation of All Things",
 "White Zetsu": "Spore Technique", "Hiashi Hyūga": "Eight Trigrams Sixty-Four Palms", "Darui": "Black Panther",
 "Utakata": "Soap Bubble Ninjutsu", "Han": "Steam Armour", "C": "Lightning Release: Lightning Illusion Flash of Lightning Pillar", "Kurotsuchi": "Quicklime Congealing Technique",
 "Pakura": "Scorch Release: Extremely Steaming Murder", "Third Kazekage": "Iron Sand Drizzle", "Kidōmaru": "Spider Bow: Fierce Rip",
 "Jirōbō": "Earth Release Barrier: Earth Prison Dome of Magnificent Nothingness", "Zaku Abumi": "Decapitating Airwaves",
 "Shukaku": "Drilling Air Bullet", "Black Zetsu": "Mayfly", "Gyūki": "Ink Creation", 
 "Rasa": "Gold Dust", "Sakon and Ukon": "Parasite Demon Demolition Technique", "Gamabunta": "Water Gun Technique",
  
  "Chōjūrō": "Hiramekarei", "Rōshi": "Lava Release Chakra Mode",
 "Kinkaku": "Benihisago", "Matatabi": "Two-Tailed Cat Flame Incineration Slash", "Isobu": "Coral Palm", "Fū": "Scale Powder",
}
p = wiki.pages("naruto-en", list(SIG.values()), props="pageimages|langlinks|info")
out = {}
for who, j in SIG.items():
    pg = p[j]
    img = (pg.get("original") or {}).get("source")
    print(f"{who[:20]:20} {j[:45]:45} -> {pg.get('title','')[:45]:45} {'MISSING' if pg.get('missing') else ''} {'IMG' if img else 'NOIMG'} FR={wiki.langlink(pg)}")
    if not pg.get("missing") and img:
        out[who] = {"jutsu": pg["title"], "image": img, "fr": wiki.langlink(pg)}
json.dump(out, open(os.path.join(HERE, ".cache/naruto_sigjutsu.json"), "w"), ensure_ascii=False, indent=1)
print(len(out), "with image")
