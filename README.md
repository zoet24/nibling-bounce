# Nibling Bounce

A retro flying game where your own face is the hero. Play it at https://zoet24.github.io/nibling-bounce/.

Take or choose a photo, crop your face into a circle, and record a word. Your face grows little wings, and it shouts your word in a squeaky voice as you fly, while the top of your head flips open. Fly through the gaps in the block columns, grab coins and snacks, and see how far you get.

## Players

Each player on the start screen keeps their own name, face, shout, look, coins and best scores. Tap a face to switch players, or tap New to add one. The coin on the Customise button and the line under it are reminders that coins can be spent there. Inside, the Style and Extras tabs have a coin too, because that's where things are for sale. Customise opens four tabs, and Back and Next step through them:

- **Me:** your name, a photo (Take opens the camera, Choose picks a saved photo), and your shout.
- **Body:** your size, your wings and the wing colour.
- **Style:** a hat, a face accessory, a cape and a trail. Drag the face accessory on the picture to move it.
- **Extras:** extra hearts and shields for your next game.

| Size | What it does |
|---|---|
| Small | Fits through gaps more easily and flies a little faster, but has one less heart |
| Medium | A good all-rounder |
| Large | Harder to squeeze through gaps, but slower, with one extra heart and a longer reach for coins |

| Wings | What they do |
|---|---|
| Small | Gentle hops give you more control in tight gaps, but storms toss you about |
| Medium | A good all-rounder |
| Big | Steady in storms and a little slower, but they fall faster, so they take more tapping and are harder to steer |

The first item in each Style row is free. The rest cost coins, which players collect in their games and spend in the Style tab. Tap an item to try it on, then tap again to buy it. Players can try on anything, even if they can't afford it yet. Bought items stay with that player.

| | Free | 150 coins | 200 to 300 coins | 600 coins and up |
|---|---|---|---|---|
| Hat | Top hat | Party hat | Bow (250) | Crown (600) |
| Face | Moustache | Sunglasses | Eye patch (300) | |
| Cape | Red | Blue | Purple (250) | Gold (1,000) |
| Trail | Sparkles | | Bubbles (200) | Rainbow (800) |

Extra hearts and shields cost 100 coins for the first, 200 for the second and 300 for the third, with up to three of each. There are also two umbrellas, described under Storms. Tap one to see how you'd start, then tap again to buy it. They only last for one game: the first tap uses them up, and the prices go back to the start. Extra hearts also raise the most hearts you can have in that game, which is normally 5.

Sizes, wings and wing colours are always free, because they change how you fly rather than how you look.

The top left of the start screen shows the player's coins to spend and how many hearts they'll start with, and the top right shows their best score on the chosen level. They change as you switch player, level or size, and the coins and hearts stay in the same place during a game. The best score makes way for the race. The music plays on the start screen too, after your first tap or key press. The speedometer in the bottom left corner shows how fast you'll start, and the scenery moves at that speed. It starts between 15 and 30 mph, depending on the level, size and wings. During a game it follows your real speed, building slowly at first, shaking when you go really fast and smoking when you eat a chilli.

## Accessibility

- **Phones:** buttons are at least 40 pixels tall and text is at least 12 pixels. The tabs and bottom buttons stay put while the rest of the menu scrolls, and long rows swipe sideways.
- **Less motion:** if your device is set to reduce motion, the screen and the speedometer don't shake, and lightning doesn't flash the whole sky.
- **Screen readers:** the menus are labelled, but the game itself needs sight.

## Leaderboard

The Leaderboard button shows the top 10 scores for each level, from everyone who plays, with each player's name, the size and wings they flew with, and a small picture of them in the outfit they wore for that score. Scores from before outfits were saved just show the face. The Today tab shows the best 10 scores since midnight, and the All time tab shows the best 10 scores ever. Both cover all three levels together, with each score labelled with the level it was played on. Your own best score is highlighted on every tab, and if it's outside the top 10 it shows as an extra row at the bottom with your rank. After each game you see your score and where it landed. A day starts at midnight in the UK, wherever you're playing. Without a connection it shows the scores from that device instead, and new scores are sent next time there's a connection.

### The race

During a game the top right shows a small moving leaderboard: your place and score on the level you're playing, and the next person to beat above you. Everyone who has played that level is in it once, at their best score, and so is your own best. When you overtake someone you climb past them and the next one comes in. Once you're top of the level, the All time champion is the last one to catch.

Your place counts every score, like the Leaderboard screen does, so it can jump by more than one when you pass somebody. The scores are fetched before you take off, so they don't change during a game. Without a connection you race the scores saved on that device.

### Rewards

Taking first place on a leaderboard wins coins to spend, with a kerching and a message under the coins.

| | Coins | When |
|---|---|---|
| Easy | 100 | After the game |
| Medium | 200 | After the game |
| Hard | 300 | After the game |
| All time | 500 | After the game |
| Today | 250 | The next time you play after the day has finished, for whoever was top at midnight |

One game can win several at once. Beating your own top score doesn't pay again: you have to take first place from someone else, or be first on an empty leaderboard.

Being top also unlocks a costume in the Prize row of the Style tab. The character changes into it in a puff of smoke, and you can take it off or put it back on there. Anyone can try them on, but they're greyed out until you're top. They cover your hat, cape and trail, and they're only for show.

- **Unicorn:** for whoever is top of Today, until someone beats them or the day ends.
- **Dragon:** for whoever is top of All time, until someone beats them.

After a win the message also says how many points you won by. It stays up for 5 seconds, plus 3 for each extra thing it has to say, and tapping it closes it sooner. It never shows during a game. When you've just opened the page it waits for your first tap or key press, because browsers don't allow sound before that.

When you lose first place you go back to what you wore before. Without a connection, rewards wait until the game can reach the leaderboard. To see the rewards without winning, open http://localhost:8765/?prize=hard,all on your own computer. It doesn't add any real coins.

### Daily streak

Coming back on consecutive days wins a random 5 to 25 coins each day. The first day starts the streak, and the coins start on the second. Missing a day starts it again. Each player has their own streak, which counts when they're picked on the start screen. Days change at UK midnight, and it works without a connection. To see the message, open http://localhost:8765/?streak=3 on your own computer. It doesn't add any real coins.

There are no accounts. A player lives on one device, so playing on another device means starting a new player.

### Playing without internet

The first visit saves a copy of the game on the device (`sw.js`), so after that it opens with or without a connection. Opening it online fetches any update first, waiting up to 2.5 seconds. If the update is slower than that, it's ready for next time. Offline, the leaderboard shows the device's own scores, and new ones are sent once the game is open with a connection.

The Play offline button on the start screen explains how to open the game without internet on that kind of device. On Android that means adding it to the home screen. iPhones and iPads are told to keep using the same browser, because a home screen app there can't see the players from Safari and starts with a new one.

## How to play

- **Computer:** Space or the Up arrow flies up. M turns the music on or off, S does the same for sound effects and shouts, and F switches to full screen. The buttons for these are hidden during a game, but the keys still work.
- **Phone:** tap anywhere to fly up. Phones need to be held sideways. Turning one upright pauses the game. The Controls button switches to Flick mode, where you flick the phone upwards to fly.
- The game stretches to fill the width of any screen. The Full screen button hides the browser bars. iPhones don't allow full screen for web pages, so there it explains how to add the game to the home screen instead.

## Levels

| | Easy | Medium | Hard |
|---|---|---|---|
| Hearts | 4 | 3 | 2 |
| Points | x1 | x2 | x3 |
| Coins to spend, for each coin you grab | 1 | 2 | 3 |
| Gaps | Widest | Middle | Tightest |
| Speed-up per coin cloud, up to 1.9 times the starting speed | 6% | 8% | 6.5% |
| Speed-up per coin cloud after that | 1% | 1.2% | 1.4% |
| Gaps are at their tightest after about | 2 minutes | 1.5 minutes | 2 minutes |

Some columns have a wide safe gap and a tight gap full of coins. Every ninth column is open sky with a cloud of coins. After each coin cloud the game shifts up a gear: the blocks, the scenery and the music all get faster. The speed builds to 1.9 times where it started, in about 4 minutes on Easy and 2.5 on Medium and Hard. After that it keeps creeping up for as long as you last, so the game never stops getting harder. The gaps stop shrinking once they're at their tightest, so there's always room to get through, and the music stops speeding up so you can still hear it calm down after a storm.

After a crash you see your score and the leaderboard, then go back to the start screen so the next player can take a turn.

Collect coins in a row and the coin sound climbs higher, up to a top note. It starts again from the bottom when there's a break.

## Power-ups

Your shout plays on the first tap and every fifth tap after that. Some power-ups change how it sounds.

| Pick-up | What it does | Your shout |
|---|---|---|
| Burger | Big and slow | Deep and slow |
| Broccoli | Tiny and fast | Tiny and high |
| Shield bubble | Survives one crash | Normal |
| Magnet | Pulls coins towards you | Normal |
| Chilli | Speed burst and double points from coins | High and fast, nonstop until the chilli wears off |
| Ice cream | Brain freeze: gravity flips, and you spin upside down to match. A second one spins you back | Shivery and wobbly |
| Feather | Floaty gravity | High and floaty |
| Anvil | Drops like a stone, but blocks the wind in a storm | Very deep and very slow |
| Ghost | Fly through blocks for a few seconds | Spooky echo |
| Heart | One extra heart, up to 5 (more if you bought extra hearts) | Normal |

With two voice-changing power-ups at once, the stronger one wins: chilli, then ghost, anvil, burger, broccoli, feather and ice cream.

Power-ups stack. Eat the same thing again while it is still working and the effect gets stronger, up to three times: two burgers make you extra big and slow, and three make you huge. Each one has its own timer, so the effect wears off one step at a time. The voice goes further too. Each ice cream flips gravity again, so two put you the right way up until the first runs out. The ghost lasts longer instead, shields add an extra crash each, and burger and broccoli still cancel each other out.

## Storms

The first storm comes 30 to 45 seconds into a game. It lasts 10 to 20 seconds, with a rumble of thunder and a darker sky about 3 seconds before. Rain pours, lightning flashes, the music goes wild, the blocks shake and there's a snack in every gap.

Gusts of wind blow you up, down, left and right, and arrows show which way. Big wings halve the push, small wings make it stronger, and an anvil blocks it. Every storm is a bit windier and longer than the last. The first few grow the most, then it slows down. Get through a storm and you earn bonus coins to spend.

An umbrella from the Extras tab halves the push for one game. You can carry one at a time, held over your head, and it doesn't make you any easier to hit.

- **Cheap (250 coins):** the wind whisks it away at the end of the first storm.
- **Sturdy (500 coins):** it always lasts two storms. At the end of the second and every storm after that, there's a 50% chance it blows away.

| | Easy | Medium | Hard |
|---|---|---|---|
| Calm between storms | 45 to 70 seconds | 35 to 55 seconds | 25 to 40 seconds |
| Most a storm can grow | 30% windier, 5 seconds longer | 50% windier, 8 seconds longer | 60% windier, 10 seconds longer |
| Gust strength | Gentle | Strong | Fierce |
| Coins for surviving | 5 | 10 | 15 |

## Privacy

Each player's name, small round photo and scores (with the level, date, size, wings and outfit) go on the online leaderboard, where anyone who opens the game can see them. The service also keeps a list of the rewards each player has won. Everything else stays in the browser on that device: the full-size photo, recordings, coins, items and daily streak.

Deleting a player in Customise also removes their name, photo, scores and rewards from the online leaderboard. Clearing the browser's site data deletes the players on that device but not their online scores, and the game can't remove those afterwards.

The live site also uses Cloudflare Web Analytics to count visits. It doesn't use cookies or include players' names, photos or scores. It shows totals such as page views, countries and types of device.

## Running it locally

There is no build step. `index.html` loads `css/style.css` and the scripts in `js/` in order, and the scripts share one set of names. Serve the folder and open it in a browser:

```
python3 -m http.server 8765
```

Then go to http://localhost:8765. The microphone and camera need a secure page, so they work on the GitHub Pages site or on `localhost`, but not when you open the file directly.

## The online leaderboard service

`server/` holds a small Cloudflare Worker with a D1 database. It needs Node 22 or newer. To run a copy on your computer, which the game uses whenever it's opened on `localhost`:

```
cd server
npx wrangler@4 d1 execute nibling-bounce --local --file schema.sql
npx wrangler@4 dev --port 8787
```

These work on the live database. Swap `--remote` for `--local` to try them on your computer's copy first.

- Add the outfit column, once, to a database made before scores kept it: `npx wrangler@4 d1 execute nibling-bounce --remote --file add-outfit.sql`
- Add any tables that are missing, such as the ones for rewards. It leaves existing scores alone: `npx wrangler@4 d1 execute nibling-bounce --remote --file schema.sql`
- Count players: `npx wrangler@4 d1 execute nibling-bounce --remote --command "SELECT COUNT(*) FROM players"`
- Find a player: `npx wrangler@4 d1 execute nibling-bounce --remote --command "SELECT pid, name FROM players WHERE name = 'Biscuit'"`
- Remove a player: `npx wrangler@4 d1 execute nibling-bounce --remote --command "DELETE FROM scores WHERE pid = 'their pid'; DELETE FROM prizes WHERE pid = 'their pid'; DELETE FROM players WHERE pid = 'their pid'"`

## Switched off for now

Columns can slide up and down after 2 minutes on Medium and 1 minute on Hard, further and faster the longer you last. To try it, set `MOVING_COLUMNS` to `true` in `js/game.js`, then add `?clock=55` to the local address to start each game with 55 seconds already played.
