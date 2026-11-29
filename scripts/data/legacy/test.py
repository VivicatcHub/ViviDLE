post = [
    {"from": 1, "to": 19, "value": "Prologue"},
    {"from": 20, "to": 67, "value": "Chūnin Exams"},
    {"from": 68, "to": 80, "value": "Konoha Crush"},
    {"from": 81, "to": 100, "value": "Search for Tsunade"},
    {"from": 101, "to": 106, "value": "Land of Tea Escort Mission"},
    {"from": 107, "to": 135, "value": "Sasuke Recovery Mission"},
    {"from": 136, "to": 141, "value": "Land of Rice Fields Investigation Mission"},
    {"from": 142, "to": 147, "value": "Mizuki Tracking Mission"},
    {"from": 148, "to": 151, "value": "Bikochu Search Mission"},
    {"from": 152, "to": 157, "value": "Kurosuki Family Removal Mission"},
    {"from": 159, "to": 160, "value": "Gosunkugi Capture Mission"},
    {"from": 162, "to": 167, "value": "Cursed Warrior Extermination Mission"},
    {"from": 169, "to": 173, "value": "Kaima Capture Mission"},
    {"from": 175, "to": 176, "value": "Buried Gold Excavation Mission"},
    {"from": 178, "to": 183, "value": "Star Guard Mission"},
    {"from": 187, "to": 191, "value": "Peddlers Escort Mission"},
    {"from": 195, "to": 196, "value": "Third Great Beast"},
    {"from": 197, "to": 201, "value": "Konoha Plans Recapture Mission"},
    {"from": 203, "to": 207, "value": "Yakumo Kurama Rescue Mission"},
    {"from": 209, "to": 212, "value": "Gantetsu Escort Mission"},
    {"from": 213, "to": 215, "value": "Menma Memory Search Mission"},
    {"from": 216, "to": 220, "value": "Sunagakure Support Mission"},
]

next = [
    {"from": 1, "to": 32, "value": "Kazekage Rescue Mission"},
    {"from": 33, "to": 53, "value": "Tenchi Bridge Reconnaissance Mission"},
    {"from": 54, "to": 71, "value": "Twelve Guardian Ninja"},
    {"from": 72, "to": 88, "value": "Akatsuki Suppression Mission"},
    {"from": 89, "to": 112, "value": "Three-Tails' Appearance"},
    {"from": 113, "to": 126, "value": "Itachi Pursuit Mission"},
    {"from": 127, "to": 133, "value": "Tale of Jiraiya the Gallant"},
    {"from": 134, "to": 143, "value": "Fated Battle Between Brothers"},
    {"from": 144, "to": 151, "value": "Six-Tails Unleashed"},
    {"from": 152, "to": 175, "value": "Pain's Assault"},
    {"from": 176, "to": 196, "value": "Past Arc: The Locus of Konoha"},
    {"from": 197, "to": 214, "value": "Five Kage Summit"},
    {"from": 215, "to": 222, "value": "Fourth Shinobi World War: Countdown"},
    {"from": 223, "to": 260, "value": "Paradise Life on a Boat"},
    {"from": 261, "to": 289, "value": "Fourth Shinobi World War: Confrontation"},
    {"from": 290, "to": 321, "value": "Power"},
    {"from": 322, "to": 348, "value": "Fourth Shinobi World War: Climax"},
    {
        "from": 349,
        "to": 377,
        "value": "Kakashi's Anbu: The Shinobi That Lives in the Darkness",
    },
    {"from": 378, "to": 393, "value": "Birth of the Ten-Tails' Jinchūriki"},
    {"from": 394, "to": 431, "value": "In Naruto's Footsteps: The Friends' Paths"},
    {
        "from": 432,
        "to": 450,
        "value": "Jiraiya Shinobi Handbook: The Tale of Naruto the Hero",
    },
    {"from": 451, "to": 451, "value": "Kaguya Ōtsutsuki Strikes"},
    {"from": 452, "to": 479, "value": "Itachi Shinden Book: Light and Darkness"},
    {"from": 480, "to": 483, "value": "Childhood"},
    {"from": 484, "to": 488, "value": "Sasuke Shinden: Book of Sunrise"},
    {
        "from": 489,
        "to": 493,
        "value": "Shikamaru Hiden: A Cloud Drifting in Silent Darkness",
    },
    {"from": 494, "to": 495, "value": "Konoha Hiden: The Perfect Day for a Wedding"},
]

print("[", end="")
for v in post:
    print(f'"{v["value"]}"', end=",")
for v in next:
    print(f'"{v["value"]}"', end=",")
print("]")
