# Nibling Bounce

A retro flying game where your own face is the hero. Play it at https://zoet24.github.io/nibling-bounce/.

Upload a photo, crop your face into a circle, and record a word. Your face grows little wings, and every flap shouts your word in a squeaky voice while the top of your head flips open. Fly through the gaps in the block columns, grab coins and snacks, and see how far you get.

## How to play

- **Computer:** Space or the Up arrow flaps. The Down arrow dives. M turns the music on or off, and F switches to full screen.
- **Phone:** tap anywhere to flap. Turn the phone sideways for a bigger screen. The Controls button switches to Flick mode, where you flick the phone upwards to flap.
- Tap faster, or flick harder, and the shout gets louder.
- The game stretches to fill the width of any screen. The Full screen button hides the browser bars. iPhones don't allow full screen for web pages, so tap Share, then "Add to Home Screen", and open the game from there instead.

## Levels

| | Easy | Medium | Hard |
|---|---|---|---|
| Hearts | 5 | 3 | 1 |
| Points | x1 | x2 | x3 |
| Gaps | Widest | Middle | Tightest |
| Speed-up per coin cloud | 6% | 8% | 10% |

Some columns have a wide safe gap and a tight gap full of coins. Every ninth column is open sky with a cloud of coins. After each coin cloud the game shifts up a gear: the blocks, the scenery and the music all get faster, up to 1.9 times the starting speed.

After a crash the game returns to the start screen and shows your score, so the next player can change the face, the shout or the level.

## Power-ups

Your shout plays on the first flap and every fifth flap after that. Some power-ups change how it sounds.

| Pick-up | What it does | Your shout |
|---|---|---|
| Burger | Big and slow | Deep and slow |
| Broccoli | Tiny and fast | Tiny and high |
| Shield bubble | Survives one crash | Normal |
| Magnet | Pulls coins towards you | Normal |
| Chilli | Speed burst and double coins | High and fast, nonstop until the chilli wears off |
| Ice cream | Brain freeze: gravity flips upside down | Shivery and wobbly |
| Feather | Floaty gravity | High and floaty |
| Anvil | Drops like a stone | Very deep and very slow |
| Ghost | Fly through blocks for a few seconds | Spooky echo |
| Heart | One extra heart, up to 5 | Normal |

With two voice-changing power-ups at once, the stronger one wins: chilli, then ghost, anvil, burger, broccoli, feather and ice cream.

Power-ups stack. Eat the same thing again while it is still working and the effect gets stronger, up to three times: two burgers make you extra big and slow, and three make you huge. The voice goes further too. Ice cream and the ghost last longer instead, shields add an extra crash each, and burger and broccoli still cancel each other out.

## Storms

Every 2000 points a storm blows in for 10 seconds. The sky goes dark, rain pours, lightning flashes with thunder, the music goes wild and the blocks shake. A snack appears in every gap and between the columns. Then the sun comes back out.

## Privacy

Your photo and recording never leave your device. The game saves the cropped face and best scores in your own browser only.

## Running it locally

The whole game is one file, `index.html`, with no build step. Open it in a browser to play. The microphone needs a secure page, so recording works on the GitHub Pages site or on `localhost`, and may not work when you open the file directly.
