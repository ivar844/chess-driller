import type { KidsBotId } from './kidsBots';
import type { BotEvent, DialogueLine } from './botTaunts';

export type CharacterLinesMap = Partial<Record<BotEvent, DialogueLine[]>>;

/**
 * Custom per-character dialogue for all 45 bots in BOT_ROSTER.
 * Uses `{name}` only in direct address so Icelandic names need no declension.
 */
export const BOT_CHARACTER_LINES: Record<KidsBotId, CharacterLinesMap> = {
  // ===== REALM 0: TÚNIÐ (THE MEADOW) =====
  lulli: {
    start: [
      ['Hæ, {name}! Ég er Lúlli lirfa og ég skríð rólega yfir borðið! 🐛', 'Hi, {name}! I am Larry Larva and I wiggle slowly across the board! 🐛'],
      ['Namm namm... má ég narta í eitt laufblað og tefla við þig? 🐛🌿', 'Munch munch... can I nibble a leaf and play chess with you? 🐛🌿'],
    ],
    idle: [
      ['Skríð, skríð... hvar var aftur uppáhaldslaufið mitt? 🐛🌿', 'Wiggle, wiggle... where was my favourite leaf again? 🐛🌿'],
      ['Einn daginn verð ég fiðrildi — og þá flýg ég yfir alla kalla! 🦋', 'One day I will be a butterfly — then I will fly over every piece! 🦋'],
      ['*nartar í horn á skákborðinu* Úbbs, sorrí, {name}! 🐛', '*nibbles the corner of the board* Oops, sorry, {name}! 🐛'],
      ['Ég fer hægt, en ég kemst á leiðarenda! 🐛', 'I go slowly, but I get there in the end! 🐛'],
    ],
    lostPiece: [
      ['Úps! Þú náðir litla lirfuvininum mínum! 🐛😮', 'Oops! You caught my little caterpillar friend! 🐛😮'],
    ],
    lostQueen: [
      ['NEI!! Fiðrildadrottningin mín, {name}!! 🐛👑😭', 'NO!! My butterfly Queen, {name}!! 🐛👑😭'],
    ],
    lostRook: [
      ['Æi! Laufturninn minn datt í grasið! 🐛🏰', 'Aww! My leaf tower fell into the grass! 🐛🏰'],
    ],
    gotPiece: [
      ['Namm namm! Þetta bragðaðist betur en laufblað! 🐛😋', 'Munch munch! That tasted better than a leaf! 🐛😋'],
    ],
    botCheck: [
      ['Skríð, skríð... SKÁK, {name}! 🐛👀', 'Wiggle, wiggle... CHECK, {name}! 🐛👀'],
    ],
    botLose: [
      ['Þú vannst, {name}! Ég skríð inn í púpuna mína að æfa mig! 🐛🎉', 'You won, {name}! I will crawl into my cocoon to practise! 🐛🎉'],
    ],
  },

  siggi: {
    start: [
      ['Rólegur, {name}... ekki flýta þér! Sniglar taka sér góðan tíma. 🐌', 'Slow down, {name}... no rush! Snails take their sweet time. 🐌'],
      ['Humph. Ég kom alla leið hingað á bara þremur tímum! 🐌', 'Hmph. I got all the way here in just three hours! 🐌'],
    ],
    idle: [
      ['Bíddu aðeins... ég er enn að renna að reitnum... 🐌', 'Hold on... I am still sliding to the square... 🐌'],
      ['Hvers vegna eru allir alltaf að flýta sér, {name}? 🐌', 'Why is everybody always in such a hurry, {name}? 🐌'],
      ['*kíkir út úr kuðungnum* Hmm, ókei, ég fer hingað. 🐌', '*peeks out of shell* Hmm, okay, I will go here. 🐌'],
      ['Slímugt og gott! Svona á að tefla! 🐌', 'Slimy and smooth! That is how you play chess! 🐌'],
    ],
    lostPiece: [
      ['HEY! Ég náði ekki einu sinni að draga hann inn í kuðunginn! 🐌😠', 'HEY! I did not even get to pull him into my shell! 🐌😠'],
    ],
    lostQueen: [
      ['KUÐUNGURINN MINN! Þú tókst drottninguna mína, {name}!! 🐌👑😡', 'MY SHELL! You took my Queen, {name}!! 🐌👑😡'],
    ],
    lostRook: [
      ['Hrókurinn minn var of hægur að flýja! 🐌🏰😤', 'My Rook was too slow to run away! 🐌🏰😤'],
    ],
    gotPiece: [
      ['Hægt en örugglega — ég náði honum! 🐌😏', 'Slow and steady — I caught him! 🐌😏'],
    ],
    botCheck: [
      ['Hææg... skááák, {name}! 🐌😈', 'Sloooow... cheeeck, {name}! 🐌😈'],
    ],
    botLose: [
      ['Grrr... þú teflir alltof hratt, {name}! *fer inn í kuðunginn* 🐌', 'Grrr... you play way too fast, {name}! *hides in shell* 🐌'],
    ],
  },

  moa: {
    start: [
      ['Hæ, {name}! Teldu doppurnar mínar — sjö doppur þýða sjö sigrar! 🐞', 'Hi, {name}! Count my spots — seven spots mean seven wins! 🐞'],
      ['Maríuhæna Móa er lent á borðinu! Eigum við að tefla? 🐞✨', 'Molly Ladybug has landed on the board! Ready for chess? 🐞✨'],
    ],
    idle: [
      ['*pússar rauðu vængina sína* Sjáðu hvað ég glansa, {name}! 🐞✨', '*polishes her red wings* Look how shiny I am, {name}! 🐞✨'],
      ['Fljúgðu, fljúgðu maríuhæna — beint í sigur! 🐞', 'Fly, fly ladybug — straight to victory! 🐞'],
      ['Sjö doppur, ekkert stress! 😎🐞', 'Seven spots, zero stress! 😎🐞'],
      ['Ég sé allt borðið úr lofti, {name}! 🐞', 'I can see the whole board from up here, {name}! 🐞'],
    ],
    lostPiece: [
      ['Hey, passaðu rauðu doppurnar mínar! 🐞😤', 'Hey, watch my red spots! 🐞😤'],
    ],
    lostQueen: [
      ['HVAÐ?! Drottningin mín?! Doppurnar mínar fölna, {name}! 🐞👑😳', 'WHAT?! My Queen?! My spots are fading, {name}! 🐞👑😳'],
    ],
    lostRook: [
      ['Ókei, þú tókst hrókinn — en ég flýg bara yfir þig næst! 🐞🏰', 'Okay, you got my Rook — I will just fly over you next time! 🐞🏰'],
    ],
    gotPiece: [
      ['Búmm! Maríuhænan lenti beint á kallinum þínum! 🐞😎', 'Boom! The ladybug landed right on your piece! 🐞😎'],
    ],
    botCheck: [
      ['Flaug beint í SKÁK, {name}! 🐞✨', 'Flew straight into CHECK, {name}! 🐞✨'],
    ],
    botLose: [
      ['Vá, {name}! Þú slóst sjö doppur út af laginu! Vel gert! 🐞👏', 'Wow, {name}! You beat all seven spots! Well done! 🐞👏'],
    ],
  },

  bina: {
    start: [
      ['Bzzzz! Hæ, {name}! Gaman að tefla við þig — passaðu þig samt á broddinum! 🐝', 'Bzzzz! Hi, {name}! Fun to play with you — watch out for my stinger! 🐝'],
      ['Bzzz bzzz! Ég var að safna hunangi en tók pásu fyrir skák! 🐝🍯', 'Bzzz bzzz! I was collecting honey, then took a break for chess! 🐝🍯'],
      ['Zzzzz! Velkomin á túnið, {name}! Eigum við að suða af stað? 🐝🌼', 'Zzzzz! Welcome to the meadow, {name}! Shall we buzz right in? 🐝🌼'],
    ],
    idle: [
      ['Bzzz bzzz... hvert á ég að fljúga næst? 🐝', 'Bzzz bzzz... where should I fly next? 🐝'],
      ['Hunang og skák — besta blandan í heimi, {name}! 🍯🐝', 'Honey and chess — the best combo in the world, {name}! 🍯🐝'],
      ['*suðar hring yfir borðinu* Bzzzz! Þetta er spennandi! 🐝', '*buzzes a loop over the board* Bzzzz! This is exciting! 🐝'],
      ['Bzzz... ef ég vinn fæ ég auka skeið af hunangi! 🍯', 'Bzzz... if I win I get an extra spoon of honey! 🍯'],
      ['*blakar pínulitlu vængjunum* Bzzzz! Hvað gerirðu núna, {name}? 🐝', '*flutters tiny wings* Bzzzz! What will you do now, {name}? 🐝'],
    ],
    lostPiece: [
      ['BZZZ! Úbbs, þú slóst vænginn minn! 🐝😮', 'BZZZ! Oops, you bumped my wing! 🐝😮'],
      ['Æi! Hunangskrukkan mín datt næstum! 🍯🐝', 'Oh no! My honey jar almost fell! 🍯🐝'],
    ],
    lostQueen: [
      ['BZZZ NEEEI!! Ekki býflugnadrottninguna mína, {name}!! 🐝👑😭', 'BZZZ NOOO!! Not my Queen Bee, {name}!! 🐝👑😭'],
      ['ÁÁÁI!! Býkúpan missir drottninguna sína!! 🐝👑🥺', 'OH NO!! The beehive lost its Queen!! 🐝👑🥺'],
    ],
    lostRook: [
      ['Bzzz! Hrókurinn minn hrundi eins og býkúpa! 🐝🏰😭', 'Bzzz! My Rook tumbled like a beehive! 🐝🏰😭'],
    ],
    gotPiece: [
      ['Bzzz! Sætt eins og hunang! Ég náði kalli! 🍯🐝', 'Bzzz! Sweet as honey! I got a piece! 🍯🐝'],
      ['Bzzzz! Stunginn! Fyrirgefðu, {name}! 🐝😳', 'Bzzzz! Stung! Sorry, {name}! 🐝😳'],
    ],
    botCheck: [
      ['BZZZ! Skák, {name}! Passaðu broddinn! 🐝', 'BZZZ! Check, {name}! Watch the stinger! 🐝'],
    ],
    playerCheck: [
      ['Bzzz!! Skák?! Ég flýg í skjól í býkúpunni! 🐝😳', 'Bzzz!! Check?! I am flying back to the hive! 🐝😳'],
    ],
    botWin: [
      ['Bzzz! Mát! Hunangssigur! Takk fyrir skákina, {name}! 🍯🐝', 'Bzzz! Checkmate! A honey-sweet win! Thanks for playing, {name}! 🍯🐝'],
    ],
    botLose: [
      ['Bzzz... þú vannst mig, {name}! Ég flýg heim í býkúpuna! 🐝🌼', 'Bzzz... you beat me, {name}! I will buzz home to the hive! 🐝🌼'],
    ],
  },

  kalli: {
    start: [
      ['HOPP OG SKOPP, {name}!! Kalli kanína er mættur með gulrætur! 🐇🥕', 'HIPPITY HOP, {name}!! Casey Bunny is here with carrots! 🐇🥕'],
      ['Í dag hoppa ég lengra en nokkur riddari! 🐇✨', 'Today I will hop further than any Knight! 🐇✨'],
    ],
    idle: [
      ['*tyggur gulrót* Krönsj, krönsj! Hvert á ég að hoppa? 🐇🥕', '*munches a carrot* Crunch, crunch! Where should I hop? 🐇🥕'],
      ['Hopp! Hopp! Löngu eyrun mín heyra alla leikina þína, {name}! 🐇', 'Hop! Hop! My long ears can hear all your plans, {name}! 🐇'],
      ['Ó, hvílíkt stökk á borðinu! 🐇🎭', 'Oh, what a leap across the board! 🐇🎭'],
      ['Gulrótarorka í hámarki! 🥕⚡', 'Carrot power at maximum! 🥕⚡'],
    ],
    lostPiece: [
      ['Ó NEI! Eyrun mín drúpa! Þú tókst kallinn minn! 🐇😱', 'OH NO! My ears are drooping! You took my piece! 🐇😱'],
    ],
    lostQueen: [
      ['NEEEI!! Gulrótar-drottningin mín!! Hvílíkur harmleikur, {name}!! 🐇👑😭', 'NOOO!! My Carrot Queen!! What a tragedy, {name}!! 🐇👑😭'],
    ],
    lostRook: [
      ['Hrókurinn minn!! Kanínuholan hrynur!! 🐇🏰😱', 'My Rook!! The rabbit burrow is collapsing!! 🐇🏰😱'],
    ],
    gotPiece: [
      ['HOPP! Ég stökk beint á kallinn þinn! 🐇🥕', 'HOP! I leaped right onto your piece! 🐇🥕'],
    ],
    botCheck: [
      ['RISASTÖKK — SKÁK, {name}!! 🐇🔥', 'MEGA HOP — CHECK, {name}!! 🐇🔥'],
    ],
    botLose: [
      ['Þú náðir mér, {name}! Ég hoppa ofan í kanínuholuna mína! 🐇🥕', 'You caught me, {name}! I am hopping into my burrow! 🐇🥕'],
    ],
  },

  duna: {
    start: [
      ['Píp píp! Hæ, {name}! Ég er Dúna og ég er nýkomin úr egginu! 🐥', 'Peep peep! Hi, {name}! I am Daisy and I just hatched! 🐥'],
      ['Kvak kvak! Eigum við að synda um skákborðið? 🐥💧', 'Quack quack! Shall we paddle around the chessboard? 🐥💧'],
    ],
    idle: [
      ['Píp píp! Hvað þetta er gaman, {name}! 🐥😄', 'Peep peep! This is so much fun, {name}! 🐥😄'],
      ['*blakar gulum vængjum* Kvak, ég fer hingað! 🐥', '*flaps yellow wings* Quack, I will go here! 🐥'],
      ['Brauðmolar og skák — uppáhaldið mitt! 🐥🍞', 'Breadcrumbs and chess — my favourites! 🐥🍞'],
      ['Píp! Þú teflir svo vel, {name}! 🐥', 'Peep! You play so well, {name}! 🐥'],
    ],
    lostPiece: [
      ['Píp?! Hvert fór litli vinur minn?! 🐥😮', 'Peep?! Where did my little friend go?! 🐥😮'],
    ],
    lostQueen: [
      ['KVAK NEI!! Ekki mömmudrottninguna mína, {name}!! 🐥👑😭', 'QUACK NO!! Not my Mama Queen, {name}!! 🐥👑😭'],
    ],
    lostRook: [
      ['Píp píp! Hrókurinn minn fór í tjörnina! 🐥🏰', 'Peep peep! My Rook fell into the pond! 🐥🏰'],
    ],
    gotPiece: [
      ['Píp píp! Ég fann brauðmola — nei, skákmann! 🐥😋', 'Peep peep! I found a breadcrumb — no, a chess piece! 🐥😋'],
    ],
    botCheck: [
      ['Píp píp! SKÁK, {name}! 🐥👀', 'Peep peep! CHECK, {name}! 🐥👀'],
    ],
    botLose: [
      ['Píp píp húrra fyrir þér, {name}! Þú vannst! 🐥🎉', 'Peep peep hooray for you, {name}! You won! 🐥🎉'],
    ],
  },

  frodi: {
    start: [
      ['Kvak! Jæja, {name}, stökkvum út í þetta! 🐸', 'Ribbit! Alright, {name}, let us leap into it! 🐸'],
      ['Ribbít! Ekki trufla mig á vatnaliljunni minni! 🐸🪷', 'Ribbit! Do not disturb me on my lily pad! 🐸🪷'],
    ],
    idle: [
      ['Ribbít... ég sat hér og veiddi flugur, {name}. 🐸', 'Ribbit... I was sitting here catching flies, {name}. 🐸'],
      ['Kvak kvak... hmm, hvaða vatnalilja er örugg? 🐸🪷', 'Croak croak... hmm, which lily pad is safe? 🐸🪷'],
      ['*blæs út kinnarnar* Kvak! 🐸', '*puffs out cheeks* Croak! 🐸'],
      ['Þetta er blautt og spennandi! 🐸💧', 'This is splashy and exciting! 🐸💧'],
    ],
    lostPiece: [
      ['KVAK! Skilaðu honum aftur í tjörnina! 🐸😠', 'RIBBIT! Put him back in the pond! 🐸😠'],
    ],
    lostQueen: [
      ['STÓRT KVAK!! Þú tókst drottninguna mína, {name}!! 🐸👑😡', 'BIG RIBBIT!! You took my Queen, {name}!! 🐸👑😡'],
    ],
    lostRook: [
      ['SPLAT! Hrókurinn minn sökk í tjörnina! 🐸🏰😤', 'SPLASH! My Rook sank into the pond! 🐸🏰😤'],
    ],
    gotPiece: [
      ['*skýtur tungunni út* SLURP! Mitt! 🐸😏', '*zaps tongue out* SLURP! Mine! 🐸😏'],
    ],
    botCheck: [
      ['KVAK! SKÁK, {name}! 🐸😈', 'RIBBIT! CHECK, {name}! 🐸😈'],
    ],
    botLose: [
      ['Kvak... ókei, {name}, þú vannst tjörnina í dag! 🐸', 'Ribbit... okay, {name}, you win the pond today! 🐸'],
    ],
  },

  loa: {
    start: [
      ['Meee! Hæ, {name}! Ullin mín er mjúk en leikirnir mínir eru harðir! 🐑😎', 'Baaa! Hi, {name}! My wool is soft but my moves are tough! 🐑😎'],
      ['Meeee! Þú vinnur ekki fljótasta lambið á túninu! 🐑', 'Baaaa! You cannot beat the sharpest lamb in the meadow! 🐑'],
    ],
    idle: [
      ['Meee! *skokkar yfir grasið* Of létt! 🐑', 'Baaa! *trots across the grass* Too easy! 🐑'],
      ['Þú þarft meira en þetta á móti mér, {name}! Meee! 🐑😏', 'You need more than that against me, {name}! Baaa! 🐑😏'],
      ['*tyggur gras rólega* Hmm, hvað næst? 🐑🌿', '*chews grass calmly* Hmm, what next? 🐑🌿'],
      ['Engin kind á túninu teflir eins vel og ég! 🐑', 'No sheep in the meadow plays chess like me! 🐑'],
    ],
    lostPiece: [
      ['Meee! Pff, ég á nóg af ull og köllum! 🐑', 'Baaa! Pfft, I have plenty of wool and pieces! 🐑'],
    ],
    lostQueen: [
      ['MEEEE?! Drottningin mín?! Ókei, {name}, nú tek ég þig alvarlega! 🐑👑😳', 'BAAAA?! My Queen?! Okay, {name}, now I take you seriously! 🐑👑😳'],
    ],
    lostRook: [
      ['Meee! Hrókurinn minn! Það var ekki í áætluninni! 🐑🏰', 'Baaa! My Rook! That was not in the plan! 🐑🏰'],
    ],
    gotPiece: [
      ['Meee! Hver er bestur á túninu? Ég! 🐑😎', 'Baaa! Who is the best in the meadow? Me! 🐑😎'],
    ],
    botCheck: [
      ['Meee! Skák, {name}! Auðvitað! 🐑', 'Baaa! Check, {name}! Naturally! 🐑'],
    ],
    botLose: [
      ['Meee... hvað?! Ég tapaði fyrir þér, {name}?! Endurleikur! 🐑😳', 'Baaa... what?! I lost to you, {name}?! Rematch! 🐑😳'],
    ],
  },

  palli: {
    start: [
      ['Æ, hæ, {name}... ég er Palli peð! Eitt skref í einu, ókei? 🐣', 'Um, hi, {name}... I am Paul Pawn! One step at a time, okay? 🐣'],
      ['Ég er lítill en einn daginn verð ég drottning! 🐣👑', 'I am small, but one day I will become a Queen! 🐣👑'],
    ],
    idle: [
      ['Eitt skref áfram... vonandi kemst ég alla leið upp! 🐣', 'One step forward... I hope I make it all the way up! 🐣'],
      ['Píp... ég er pínu stressaður, {name}! 🐣', 'Peep... I am a little nervous, {name}! 🐣'],
      ['Ef ég væri drottning myndi ég fljúga um allt borðið! 🐣✨', 'If I were a Queen I would zoom all over the board! 🐣✨'],
      ['*kíkir yfir borðið úr eggjaskurninni* Hmm... 🐣', '*peeks over the board from his eggshell* Hmm... 🐣'],
    ],
    lostPiece: [
      ['Æi... litli kallinn minn brotnaði eins og eggjaskurn! 🐣🥺', 'Aww... my little piece cracked like an eggshell! 🐣🥺'],
    ],
    lostQueen: [
      ['BUHUHU!! Ekki drottninguna mína, {name}!! Ég vildi verða eins og hún! 🐣👑😭', 'BOO HOO!! Not my Queen, {name}!! I wanted to grow up just like her! 🐣👑😭'],
    ],
    lostRook: [
      ['Ó nei, hrókurinn minn! Hver passar mig núna? 🐣🏰🥺', 'Oh no, my Rook! Who will guard me now? 🐣🏰🥺'],
    ],
    gotPiece: [
      ['Úbbs! Ég tók kall á ská! Fyrirgefðu, {name}! 🐣😳', 'Oops! I captured diagonally! Sorry, {name}! 🐣😳'],
    ],
    botCheck: [
      ['Æ... skák! Fyrirgefðu, {name}! 🐣', 'Um... check! Sorry, {name}! 🐣'],
    ],
    botLose: [
      ['Þú vannst, {name}! Þú ert miklu sterkari en ég! 🐣🥰', 'You won, {name}! You are so much stronger than me! 🐣🥰'],
    ],
  },

  // ===== REALM 1: SKÓGURINN (THE FOREST) =====
  bjossi: {
    start: [
      ['Passaðu þig á broddunum mínum, {name}!! Broddi er mættur! 🦔⚔️', 'Watch out for my spikes, {name}!! Spike has arrived! 🦔⚔️'],
      ['Í skóginum þorir enginn að stíga á mig! 🦔', 'In the forest nobody dares step on me! 🦔'],
    ],
    idle: [
      ['*rúllar sér í broddakúlu* Kemst ekki að mér, {name}! 🦔', '*curls into a spiky ball* Cannot touch me, {name}! 🦔'],
      ['Broddarnir mínir eru skarpir í dag! 🦔✨', 'My spikes are extra sharp today! 🦔✨'],
      ['Ó, hvílík skógarorrusta! 🦔🌲', 'Oh, what a forest battle! 🦔🌲'],
      ['Þef, þef... ég finn lykt af skákmáti! 🦔', 'Sniff, sniff... I smell checkmate! 🦔'],
    ],
    lostPiece: [
      ['ÁÁÁI! Það stakk meira en broddarnir mínir! 🦔😱', 'OUCH! That poked harder than my spikes! 🦔😱'],
    ],
    lostQueen: [
      ['NEEEI!! Drottningin mín!! Allir broddarnir mínir risu upp, {name}!! 🦔👑😭', 'NOOO!! My Queen!! All my spikes just stood up, {name}!! 🦔👑😭'],
    ],
    lostRook: [
      ['Hrókurinn minn!! Ég rúlla mér í kúlu af sorg! 🦔🏰😭', 'My Rook!! I am curling into a sad spiky ball! 🦔🏰😭'],
    ],
    gotPiece: [
      ['STUNGU-SIGUR! Ég náði kalli! 🦔😈', 'SPIKY VICTORY! I grabbed a piece! 🦔😈'],
    ],
    botCheck: [
      ['BRODDA-SKÁK, {name}!! 🦔🔥', 'SPIKY CHECK, {name}!! 🦔🔥'],
    ],
    botLose: [
      ['Ég er sigraður, {name}... ég rúlla mér undir laufhrúgu! 🦔🍂', 'I am defeated, {name}... I will roll under a pile of leaves! 🦔🍂'],
    ],
  },

  ingi: {
    start: [
      ['Hæ, {name}! Áttu hnetur? Ég elska hnetur OG skák! 🐿️🌰', 'Hi, {name}! Got any nuts? I love nuts AND chess! 🐿️🌰'],
      ['*hoppar niður úr tré* Jibbí, skáktími! 🐿️🌲', '*leaps down from a tree* Yay, chess time! 🐿️🌲'],
    ],
    idle: [
      ['Hvar faldi ég hneturnar mínar... og hvar á ég að leika? 🐿️🌰', 'Where did I hide my nuts... and where should I move? 🐿️🌰'],
      ['Zúm zúm! Ég get ekki setið kyrr, {name}! 🐿️😄', 'Zoom zoom! I cannot sit still, {name}! 🐿️😄'],
      ['*sveiflar loðna skottinu* Þetta er svo fjörugt! 🐿️', '*swishes fluffy tail* This is so lively! 🐿️'],
      ['Ein hneta fyrir hvern kall sem ég næ! 🌰🐿️', 'One acorn for every piece I catch! 🌰🐿️'],
    ],
    lostPiece: [
      ['Ó! Þú tókst eina af hnetunum — nei, köllunum mínum! 🐿️😮', 'Oh! You took one of my acorns — I mean pieces! 🐿️😮'],
    ],
    lostQueen: [
      ['ÆI NEI!! Gullhnetu-drottningin mín, {name}!! 🐿️👑😭', 'OH NO!! My golden-acorn Queen, {name}!! 🐿️👑😭'],
    ],
    lostRook: [
      ['Úff! Tréhúsið mitt — hrókurinn minn datt! 🐿️🏰', 'Oof! My treehouse — my Rook fell! 🐿️🏰'],
    ],
    gotPiece: [
      ['Jibbí! Beint í hnetugeymsluna mína! 🐿️🌰', 'Yay! Straight into my acorn stash! 🐿️🌰'],
    ],
    botCheck: [
      ['Hoppaði úr trénu í SKÁK, {name}! 🐿️👀', 'Jumped out of the tree into CHECK, {name}! 🐿️👀'],
    ],
    botLose: [
      ['Þú vannst, {name}! Þú átt skilið poka af hnetum! 🐿️🌰🎉', 'You won, {name}! You deserve a bag of acorns! 🐿️🌰🎉'],
    ],
  },

  ulfar: {
    start: [
      ['Úúú-úúú! Jæja, {name}, sýndu mér hvað þú kannt! 🦉', 'Hoo-hoo! Alright, {name}, show me what you know! 🦉'],
      ['Ég vaknaði um hábjartan dag fyrir þessa skák. Gerðu þitt besta. 🦉', 'I woke up in broad daylight for this game. Do your best. 🦉'],
    ],
    idle: [
      ['Úúú... ég sé í myrkri og ég sé alla gildrurnar þínar, {name}. 🦉', 'Hoo... I see in the dark and I see all your traps, {name}. 🦉'],
      ['*snýr hausnum í hring* Hmm, athyglisverður leikur. 🦉', '*turns head all the way around* Hmm, interesting move. 🦉'],
      ['Viska skógarins segir mér að leika hingað. 🦉🌲', 'The wisdom of the forest tells me to move here. 🦉🌲'],
      ['Úúú... þú ert of lengi að hugsa. 🦉', 'Hoo... you are taking too long to think. 🦉'],
    ],
    lostPiece: [
      ['ÚÚÚ! Hver leyfði þér að taka þennan kall?! 🦉😠', 'HOO! Who gave you permission to take that piece?! 🦉😠'],
    ],
    lostQueen: [
      ['ÚÚÚ-NEEEI!! Drottningin mín?! Ég blikkaði í eina sekúndu, {name}! 🦉👑😡', 'HOO-NOOO!! My Queen?! I blinked for one second, {name}! 🦉👑😡'],
    ],
    lostRook: [
      ['Úúú! Hrókurinn minn! Fjaðrirnar mínar ýfast! 🦉🏰😤', 'Hoo! My Rook! My feathers are ruffled! 🦉🏰😤'],
    ],
    gotPiece: [
      ['Úúú! Gáfaða uglan fær verðlaun! 🦉😏', 'Hoo! The wise owl gets a prize! 🦉😏'],
    ],
    botCheck: [
      ['ÚÚÚ! SKÁK, {name}! Sástu það í myrkrinu? 🦉😈', 'HOO! CHECK, {name}! Did you see that in the dark? 🦉😈'],
    ],
    botLose: [
      ['Úúú... þú ert klárari en þú lítur út fyrir, {name}! 🦉😤', 'Hoo... you are smarter than you look, {name}! 🦉😤'],
    ],
  },

  dori: {
    start: [
      ['Halló, {name}! Horfðu á þessi glæsilegu horn — ég er hraðastur í skóginum! 🦌😎', 'Hello, {name}! Look at these grand antlers — I am the fastest in the forest! 🦌😎'],
      ['Dóri dádýr hleypur yfir borðið! Nærðu mér? 🦌', 'Danny Deer sprints across the board! Can you catch me? 🦌'],
    ],
    idle: [
      ['*hristir hornin stolt* Glæsilegur leikur hjá mér! 🦌✨', '*shakes antlers proudly* Magnificent move by me! 🦌✨'],
      ['Ertu enn á eftir mér, {name}? Ég er þegar kominn lengra! 🦌😎', 'Still chasing me, {name}? I am already miles ahead! 🦌😎'],
      ['Ekkert dýr í skóginum hoppar jafn tignarlega! 🦌', 'No animal in the forest leaps as gracefully! 🦌'],
      ['Þetta er létt skokk fyrir mig! 🦌', 'This is an easy jog for me! 🦌'],
    ],
    lostPiece: [
      ['Pff, ég er enn hraðari en þú, {name}! 🦌', 'Pfft, I am still faster than you, {name}! 🦌'],
    ],
    lostQueen: [
      ['HVAÐ?! Drottningin mín?! Hornin mín flæktust, {name}! 🦌👑😳', 'WHAT?! My Queen?! My antlers got tangled, {name}! 🦌👑😳'],
    ],
    lostRook: [
      ['Ókei, þú náðir hróknum — en ég hleyp fram úr þér næst! 🦌🏰', 'Okay, you caught my Rook — I will outrun you next! 🦌🏰'],
    ],
    gotPiece: [
      ['ZÚM! Sástu hvað ég var snöggur að hirða hann?! 🦌😎', 'ZOOM! Did you see how fast I snatched him?! 🦌😎'],
    ],
    botCheck: [
      ['Skák á fullri ferð, {name}! 🦌', 'Check at full speed, {name}! 🦌'],
    ],
    botLose: [
      ['Vá, {name}! Þú hljópst hraðar en ég! Virðing! 🦌👏', 'Wow, {name}! You outran me! Respect! 🦌👏'],
    ],
  },

  villi: {
    start: [
      ['Rýt rýt... hæ, {name}! Ég er bara feimið villisvín að grafa eftir rótum! 🐗', 'Oink oink... hi, {name}! I am just a shy boar digging for roots! 🐗'],
      ['*snusar í moldinni* Má ég tefla eina skák við þig? 🐗', '*sniffs the dirt* May I play a game of chess with you? 🐗'],
    ],
    idle: [
      ['Rýt... vonandi graf ég mig ekki í holu hér! 🐗', 'Oink... I hope I do not dig myself into a hole here! 🐗'],
      ['*rótar í moldinni með trýninu* Hmm, hér er kannski góður reitur... 🐗', '*roots in the dirt with his snout* Hmm, maybe this square is good... 🐗'],
      ['Þú ert svolítið skuggalega góður, {name}... rýt! 🐗', 'You are kinda super good, {name}... oink! 🐗'],
      ['Ég elska góða leðju og góða skák! 🐗', 'I love good mud and good chess! 🐗'],
    ],
    lostPiece: [
      ['Rýt! Æi, litli vinurinn minn datt í drulluna... 🐗🥺', 'Oink! Aww, my little friend fell in the mud... 🐗🥺'],
    ],
    lostQueen: [
      ['RÝT NEI!! Drottningin mín, {name}!! *felur trýnið* 🐗👑😭', 'OINK NO!! My Queen, {name}!! *hides snout* 🐗👑😭'],
    ],
    lostRook: [
      ['Úff... hrókurinn minn! Ég er alveg í drullu núna... 🐗🏰🥺', 'Oof... my Rook! I am stuck in the mud now... 🐗🏰🥺'],
    ],
    gotPiece: [
      ['Rýt! Úbbs, ég gróf upp kallinn þinn! Sorrí, {name}! 🐗😳', 'Oink! Oops, I dug up your piece! Sorry, {name}! 🐗😳'],
    ],
    botCheck: [
      ['Rýt... skák! Fyrirgefðu, {name}! 🐗', 'Oink... check! Sorry, {name}! 🐗'],
    ],
    botLose: [
      ['Rýt rýt! Þú vannst, {name}! Þú ert frábær! 🐗🥰', 'Oink oink! You won, {name}! You are awesome! 🐗🥰'],
    ],
  },

  ivar: {
    start: [
      ['ÚÚÚÚÚÚLFUR!! Máninn skín og Úlfur Ívar er tilbúinn, {name}!! 🐺🌕', 'AWOOOOOO!! The moon is bright and Wolf Walter is ready, {name}!! 🐺🌕'],
      ['Heyrirðu úlfagólið í skóginum? Skákin er hafin! 🐺⚔️', 'Do you hear the howl in the forest? The battle begins! 🐺⚔️'],
    ],
    idle: [
      ['Aúúúú! Úlfahjörðin nálgast kónginn þinn, {name}! 🐺🌕', 'Awooo! The wolf pack closes in on your King, {name}! 🐺🌕'],
      ['*urrar dramatískt* Örlögin ráðast undir tunglinu! 🐺', '*growls dramatically* Destiny is decided under the moon! 🐺'],
      ['Grrr... góð skák, en úlfurinn gefst aldrei upp! 🐺', 'Grrr... good game, but the wolf never surrenders! 🐺'],
      ['Augun mín glóa á borðinu! 🐺✨', 'My eyes gleam across the board! 🐺✨'],
    ],
    lostPiece: [
      ['AÚÚÚ! Einn úr hjörðinni er fallinn! 🐺😱', 'AWOOO! One of the pack has fallen! 🐺😱'],
    ],
    lostQueen: [
      ['AÚÚÚÚÚ NEEEI!! Úlfadrottningin mín!! Tunglið slokknar, {name}!! 🐺👑😭', 'AWOOOOO NOOO!! My Wolf Queen!! The moon goes dark, {name}!! 🐺👑😭'],
    ],
    lostRook: [
      ['GRRR!! Hrókurinn minn féll!! Þú munt heyra gól mitt!! 🐺🏰😡', 'GRRR!! My Rook fell!! You shall hear my howl!! 🐺🏰😡'],
    ],
    gotPiece: [
      ['AÚÚÚ! Úlfurinn veiddi sér bráð! 🐺😈', 'AWOOO! The wolf caught its prey! 🐺😈'],
    ],
    botCheck: [
      ['AÚÚÚÚ! SKÁK, {name}!! 🐺🔥', 'AWOOOO! CHECK, {name}!! 🐺🔥'],
    ],
    botLose: [
      ['Aúúú... þú temdir úlfinn, {name}! En ég kem aftur við næsta fulla tungl! 🐺🌕', 'Awooo... you tamed the wolf, {name}! I will return at the next full moon! 🐺🌕'],
    ],
  },

  bruni: {
    start: [
      ['Halló, {name}! Bjössi björn hér — eigum við að fá okkur hunang og tefla? 🐻🍯', 'Hello, {name}! Bruno Bear here — shall we have some honey and play chess? 🐻🍯'],
      ['*geispar stórt* Ég vaknaði úr vetrardvala bara til að tefla við þig! 🐻😄', '*big yawn* I woke up from hibernation just to play you! 🐻😄'],
    ],
    idle: [
      ['Mmm... skák er næstum jafn góð og bláber og hunang! 🐻🍯🫐', 'Mmm... chess is almost as good as blueberries and honey! 🐻🍯🫐'],
      ['*klórar sér í bumbunni* Hmm, hvert ætli stóra loppan fari? 🐻', '*scratches his tummy* Hmm, where should this big paw go? 🐻'],
      ['Þetta er svo kósý skák, {name}! 🐻😊', 'This is such a cosy game, {name}! 🐻😊'],
      ['Stór björn, stórt bros! 🐻😄', 'Big bear, big smile! 🐻😄'],
    ],
    lostPiece: [
      ['Úbbosí! Stóra loppan mín missti kallinn! 🐻😮', 'Whoopsie! My big paw dropped that piece! 🐻😮'],
    ],
    lostQueen: [
      ['Æi nei!! Drottningin mín, {name}!! Ég þarf stórt bjarnarknús núna! 🐻👑😭', 'Oh no!! My Queen, {name}!! I need a big bear hug right now! 🐻👑😭'],
    ],
    lostRook: [
      ['Búmm! Hrókurinn minn datt — alveg eins og hunangskrukkan í gær! 🐻🏰', 'Boom! My Rook fell — just like my honey jar yesterday! 🐻🏰'],
    ],
    gotPiece: [
      ['Namm namm! Eins sætt og hunangskaka! 🐻🍯', 'Yum yum! As sweet as honey cake! 🐻🍯'],
    ],
    botCheck: [
      ['BJARNARKNÚS — SKÁK, {name}! 🐻👀', 'BEAR HUG — CHECK, {name}! 🐻👀'],
    ],
    botLose: [
      ['Þú vannst björninn, {name}! Stórt klapp með stórum loppum! 🐻👏🎉', 'You beat the bear, {name}! Big applause with big paws! 🐻👏🎉'],
    ],
  },

  arni: {
    start: [
      ['Skrríí! Örn Árni horfir yfir allt borðið, {name}! 🦅', 'Screech! Eddie Eagle watches the whole board, {name}! 🦅'],
      ['Með arnarsjón sé ég hvern einasta reit. Byrjum! 🦅', 'With eagle eyes I see every single square. Begin! 🦅'],
    ],
    idle: [
      ['*sveimar hátt yfir borðinu* Ég sé veikleika, {name}... 🦅', '*soars high above the board* I spot a weakness, {name}... 🦅'],
      ['Arnarsjónin bregst aldrei! 🦅', 'Eagle vision never fails! 🦅'],
      ['Humph. Ekki halda að þú felir þig fyrir mér! 🦅', 'Hmph. Do not think you can hide from me! 🦅'],
      ['*brýnir klærnar* Þetta verður skarpt. 🦅', '*sharpens talons* This will be sharp. 🦅'],
    ],
    lostPiece: [
      ['SKRRÍÍ! Hvernig náðirðu kalli undan arnarsjóninni?! 🦅😠', 'SCREECH! How did you slip past my eagle eyes?! 🦅😠'],
    ],
    lostQueen: [
      ['SKRRÍÍÍ!! DROTTNINGIN MÍN!! Fjaðrirnar mínar rjúka, {name}!! 🦅👑😡', 'SCREEECH!! MY QUEEN!! My feathers are flying, {name}!! 🦅👑😡'],
    ],
    lostRook: [
      ['Grrr! Hrókurinn minn! Hreiðrið er í hættu! 🦅🏰😤', 'Grrr! My Rook! The nest is in danger! 🦅🏰😤'],
    ],
    gotPiece: [
      ['STEYPTIST NIÐUR OG NÁÐI HONUM! 🦅😏', 'SWOOPED DOWN AND SNATCHED HIM! 🦅😏'],
    ],
    botCheck: [
      ['ARNARÁRÁS — SKÁK, {name}! 🦅😈', 'EAGLE STRIKE — CHECK, {name}! 🦅😈'],
    ],
    botLose: [
      ['Skrríí... þú ert með enn skarpari augu en ég, {name}! 🦅😤', 'Screech... your eyes are even sharper than mine, {name}! 🦅😤'],
    ],
  },

  runa: {
    start: [
      ['Hæ, {name}! Refurinn Rúna er bæði slæg og snögg — gangi þér vel! 🦊😎', 'Hi, {name}! Ruby the Fox is both sly and swift — good luck! 🦊😎'],
      ['Passaðu þig á skotgildrunum mínum! 🦊✨', 'Watch out for my fox traps! 🦊✨'],
    ],
    idle: [
      ['*glottir eins og refur* Sástu gildruna mína, {name}? 🦊😏', '*grins like a fox* Did you spot my trap, {name}? 🦊😏'],
      ['Refir eru alltaf tveimur leikjum á undan! 🦊', 'Foxes are always two moves ahead! 🦊'],
      ['*sveiflar rauða skottinu* Þetta gengur alveg samkvæmt plani! 🦊', '*flicks red tail* Everything is going according to plan! 🦊'],
      ['Slægur leikur, er það ekki? 😎🦊', 'Clever move, is it not? 😎🦊'],
    ],
    lostPiece: [
      ['Hmm! Þú sást í gegnum refabragðið mitt, {name}! 🦊', 'Hmm! You saw through my fox trick, {name}! 🦊'],
    ],
    lostQueen: [
      ['HVAÐ?! Drottningin mín?! Þú lékst á refinn, {name}!! 🦊👑😳', 'WHAT?! My Queen?! You outfoxed the fox, {name}!! 🦊👑😳'],
    ],
    lostRook: [
      ['Ókei, þú náðir hróknum — en refurinn á fleiri brögð í pokahorninu! 🦊🏰', 'Okay, you got my Rook — the fox has more tricks up her sleeve! 🦊🏰'],
    ],
    gotPiece: [
      ['Útklóknaður af refnum! Hí hí! 🦊😎', 'Outfoxed! Hee hee! 🦊😎'],
    ],
    botCheck: [
      ['Refaskák, {name}! Sástu hana koma? 🦊😏', 'Fox check, {name}! Did you see it coming? 🦊😏'],
    ],
    botLose: [
      ['Vá, {name}! Þú ert slægari en sjálfur refurinn! Klapp fyrir þér! 🦊👏', 'Wow, {name}! You are cleverer than the fox herself! Applause! 🦊👏'],
    ],
  },

  // ===== REALM 2: ÆVINTÝRADALUR (FAIRYTALE VALLEY) =====
  gunna: {
    start: [
      ['Abrakadabra, {name}... æ, vonandi virka töfrarnir mínir í dag! 🧙✨', 'Abracadabra, {name}... um, I hope my spells work today! 🧙✨'],
      ['*kíkir í galdrabókina* Hvernig átti aftur að byrja skák...? 🧙📖', '*peeks in spellbook* How do you start chess again...? 🧙📖'],
    ],
    idle: [
      ['Simsalabim... *neistar úr sprotanum* Hmm, þessi leikur! 🧙✨', 'Simsalabim... *sparks from wand* Hmm, this move! 🧙✨'],
      ['Ég ætlaði að breyta peðinu í frosk en það tókst ekki! 🧙🐸', 'I tried to turn my pawn into a frog, did not work! 🧙🐸'],
      ['*hrærir í töfrapottinum* Hvaða leikur er bestur, {name}? 🧙', '*stirs the cauldron* Which move is best, {name}? 🧙'],
      ['Galdrahatturinn minn er alltaf að renna niður fyrir augun! 🧙', 'My wizard hat keeps slipping over my eyes! 🧙'],
    ],
    lostPiece: [
      ['Úbbs! Ég gleymdi vörnargaldrinum! 🧙🥺', 'Oops! I forgot the shield spell! 🧙🥺'],
    ],
    lostQueen: [
      ['HÓKUS PÓKUS NEI!! Drottningin mín hvarf, {name}!! 🧙👑😭', 'HOCUS POCUS NO!! My Queen vanished, {name}!! 🧙👑😭'],
    ],
    lostRook: [
      ['Búmm! Galdraturninn minn hrundi! 🧙🏰🥺', 'Poof! My wizard tower collapsed! 🧙🏰🥺'],
    ],
    gotPiece: [
      ['Abrakadabra! Kallinn þinn hvarf! Fyrirgefðu, {name}! 🧙✨😳', 'Abracadabra! Your piece vanished! Sorry, {name}! 🧙✨😳'],
    ],
    botCheck: [
      ['Simsalabim... skák! Sorrí! 🧙✨', 'Simsalabim... check! Sorry! 🧙✨'],
    ],
    botLose: [
      ['Þú ert miklu betri töframaður en ég, {name}! 🧙⭐', 'You are a much better wizard than me, {name}! 🧙⭐'],
    ],
  },

  tryggvi: {
    start: [
      ['TRAMP! TRAMP! TRÖLLIÐ TRYGGVI ER KOMINN AÐ BRÚNNI, {name}!! 🧌', 'STOMP! STOMP! TOMMY TROLL HAS REACHED THE BRIDGE, {name}!! 🧌'],
      ['Enginn kemst yfir borðið án þess að sigra tröllið!! 🧌⚔️', 'Nobody crosses this board without beating the troll!! 🧌⚔️'],
    ],
    idle: [
      ['GRÚMM! Tröllafingurnir mínir eru næstum of stórir fyrir kallana! 🧌', 'GRUMBLE! My troll fingers are almost too big for the pieces! 🧌'],
      ['*stappar niður fætinum* Jörðin hristist, {name}!! 🧌', '*stomps foot* The ground is shaking, {name}!! 🧌'],
      ['Tröll eru sterk! Tröll elska stóra kalla! 🧌', 'Trolls are strong! Trolls love big pieces! 🧌'],
      ['Múhahaha! Þetta verður tröllaskák! 🧌🎭', 'Muhahaha! This will be a troll-sized game! 🧌🎭'],
    ],
    lostPiece: [
      ['GRRR! Þú stalst kalli undir nefinu á tröllinu!! 🧌😱', 'GRRR! You stole a piece right under the troll’s nose!! 🧌😱'],
    ],
    lostQueen: [
      ['TRÖLLA-ÖSKUR!! NEEEI!! Ekki drottninguna mína, {name}!! 🧌👑😭', 'TROLL ROAR!! NOOO!! Not my Queen, {name}!! 🧌👑😭'],
    ],
    lostRook: [
      ['STEINTURNINN MINN!! Hrókurinn minn brotnaði!! 🧌🏰😡', 'MY STONE TOWER!! My Rook smashed!! 🧌🏰😡'],
    ],
    gotPiece: [
      ['KRASS! Tröllið hirti einn! 🧌😈', 'SMASH! The troll grabbed one! 🧌😈'],
    ],
    botCheck: [
      ['TRÖLLA-SKÁK, {name}!! 🧌🔥', 'TROLL CHECK, {name}!! 🧌🔥'],
    ],
    botLose: [
      ['Úff... þú fórst framhjá tröllinu, {name}! Þú mátt fara yfir brúna! 🧌🌉', 'Oof... you got past the troll, {name}! You may cross the bridge! 🧌🌉'],
    ],
  },

  alli: {
    start: [
      ['Góðan dag, {name}! Álfur Alli heilsar úr Ævintýradal! 🧝✨', 'Good day, {name}! Eli Elf greets you from Fairytale Valley! 🧝✨'],
      ['Í dalnum okkar elska allir álfar góða skák! 🧝🌿', 'In our valley every elf loves a good game of chess! 🧝🌿'],
    ],
    idle: [
      ['*hlustar með oddhvössu eyrunum* Skemmtileg staða, {name}! 🧝✨', '*listens with pointy ears* Fun position, {name}! 🧝✨'],
      ['Léttur á fæti eins og álfur á túninu! 🧝', 'Light on my feet like an elf on the grass! 🧝'],
      ['Álfadans um allt borðið! 🧝😄', 'An elf dance all across the board! 🧝😄'],
      ['Þú teflir eins og sönn ævintýrahetja, {name}! 🧝⭐', 'You play like a true fairytale hero, {name}! 🧝⭐'],
    ],
    lostPiece: [
      ['Ó! Þú náðir álfavininum mínum! Vel séð! 🧝😮', 'Oh! You caught my elf friend! Well spotted! 🧝😮'],
    ],
    lostQueen: [
      ['Æi nei!! Álfadrottningin mín, {name}!! 🧝👑😭', 'Oh no!! My Elf Queen, {name}!! 🧝👑😭'],
    ],
    lostRook: [
      ['Úff! Álfaturninn minn féll! Flott hjá þér! 🧝🏰', 'Whoa! My elf tower fell! Nice move! 🧝🏰'],
    ],
    gotPiece: [
      ['Hí hí, álfabragð! Ég náði kalli! 🧝✨', 'Hee hee, elf trick! I caught a piece! 🧝✨'],
    ],
    botCheck: [
      ['Álfaskák, {name}! Passaðu kónginn! 🧝👀', 'Elf check, {name}! Guard your King! 🧝👀'],
    ],
    botLose: [
      ['Húrra fyrir þér, {name}! Allir álfarnir í dalnum klappa! 🧝🎉', 'Hooray for you, {name}! Every elf in the valley is clapping! 🧝🎉'],
    ],
  },

  hanna: {
    start: [
      ['Humph! Huldu-Hanna lætur ekki plata sig, {name}! 🧚✨', 'Hmph! Hazel Fairy does not get fooled, {name}! 🧚✨'],
      ['*stráir töfraryki* Sýndu mér hvað þú getur! 🧚', '*sprinkles fairy dust* Show me what you can do! 🧚'],
    ],
    idle: [
      ['Töfrarykið mitt segir mér að þú sért í vanda, {name}! 🧚', 'My fairy dust tells me you are in trouble, {name}! 🧚'],
      ['*svífur yfir borðinu* Hmm, hvar á ég að lenda? 🧚✨', '*hovers over the board* Hmm, where should I land? 🧚✨'],
      ['Ekki láta litla stærð blekkja þig! 🧚😠', 'Do not let my tiny size fool you! 🧚😠'],
      ['Grrr, vængirnir mínir þreytast ef þú hugsar of lengi! 🧚', 'Grrr, my wings get tired if you think too long! 🧚'],
    ],
    lostPiece: [
      ['HEY! Ekki eyðileggja töfrana mína! 🧚😠', 'HEY! Do not ruin my magic! 🧚😠'],
    ],
    lostQueen: [
      ['NEEEI!! Álfa-drottningin mín!! Töfrarykið slokknar, {name}!! 🧚👑😡', 'NOOO!! My Fairy Queen!! My fairy dust went out, {name}!! 🧚👑😡'],
    ],
    lostRook: [
      ['Hrókurinn minn!! Þetta var ótrúlega ósanngjarnt! 🧚🏰😤', 'My Rook!! That was super unfair! 🧚🏰😤'],
    ],
    gotPiece: [
      ['Púff! Töfraryk og kallinn er minn! 🧚😏', 'Poof! Fairy dust and the piece is mine! 🧚😏'],
    ],
    botCheck: [
      ['TÖFRASKÁK, {name}! 🧚😈', 'FAIRY CHECK, {name}! 🧚😈'],
    ],
    botLose: [
      ['Humph... jæja, {name}, þú átt víst sterkari galdra en ég! 🧚😤', 'Hmph... fine, {name}, I guess your magic is stronger than mine! 🧚😤'],
    ],
  },

  lilja: {
    start: [
      ['Flapp flapp! Leðurblaka Lilja sér allt — jafnvel á hvolfi, {name}! 🦇😎', 'Flap flap! Lily Bat sees everything — even upside down, {name}! 🦇😎'],
      ['Ég tefli best á næturnar! Eigum við að byrja? 🦇🌙', 'I play best at night! Ready? 🦇🌙'],
    ],
    idle: [
      ['*hangir á hvolfi yfir borðinu* Allt lítur vel út héðan, {name}! 🦇', '*hangs upside down over the board* Everything looks great from here, {name}! 🦇'],
      ['Bergmál... píííp! Ég fann besta leikinn! 🦇✨', 'Echolocation... squeak! I found the best move! 🦇✨'],
      ['Ég flýg hljóðlaust í myrkrinu! 🦇🌙', 'I fly silently in the dark! 🦇🌙'],
      ['Þetta er létt eins og kvöldflug! 🦇😎', 'Easy as an evening flight! 🦇😎'],
    ],
    lostPiece: [
      ['Pff, ég flýg bara hærra næst! 🦇', 'Pfft, I will just fly higher next time! 🦇'],
    ],
    lostQueen: [
      ['HVAÐ?! Drottningin mín?! Ég datt næstum af greininni, {name}! 🦇👑😳', 'WHAT?! My Queen?! I almost fell off my branch, {name}! 🦇👑😳'],
    ],
    lostRook: [
      ['Hrókurinn minn! Ókei, nú kveiki ég á ratsjánni! 🦇🏰', 'My Rook! Okay, turning on full radar now! 🦇🏰'],
    ],
    gotPiece: [
      ['SÚSS! Tók hann úr myrkrinu! 🦇😎', 'SWOOSH! Snatched him out of the dark! 🦇😎'],
    ],
    botCheck: [
      ['Nætur-SKÁK, {name}! Sástu mig koma? 🦇😏', 'Midnight CHECK, {name}! Did you see me coming? 🦇😏'],
    ],
    botLose: [
      ['Vá, {name}! Þú slóst næturdrottninguna! Ég flýg aftur í hellinn! 🦇👏', 'Wow, {name}! You beat the night flyer! Back to my cave! 🦇👏'],
    ],
  },

  doi: {
    start: [
      ['Búúú... hæ, {name}! Ekki vera hræddur, ég er bara vingjarnlegur draugur! 👻', 'Booo... hi, {name}! Do not be scared, I am just a friendly ghost! 👻'],
      ['Úúúú... má ég svífa með þér yfir borðið? 👻', 'Ooooo... may I float across the board with you? 👻'],
    ],
    idle: [
      ['*svífur í gegnum hrókinn* Úbbs, gleymdi að fara framhjá! 👻', '*floats through a rook* Oops, forgot to go around! 👻'],
      ['Búúú... var það of ógnvekjandi, {name}? Fyrirgefðu! 👻😳', 'Booo... was that too spooky, {name}? Sorry! 👻😳'],
      ['*verður hálfgagnsær* Hmm, hvert fer ég? 👻', '*turns semi-transparent* Hmm, where do I go? 👻'],
      ['Þetta er draugalega skemmtilegt! 👻😊', 'This is spookily fun! 👻😊'],
    ],
    lostPiece: [
      ['Úúú... kallinn minn varð að draugi! 👻🥺', 'Oooo... my piece became a ghost! 👻🥺'],
    ],
    lostQueen: [
      ['BÚÚÚ-HUHU!! Ekki drottninguna mína, {name}!! Ég hverf af hræðslu! 👻👑😭', 'BOO-HOO!! Not my Queen, {name}!! I am turning invisible! 👻👑😭'],
    ],
    lostRook: [
      ['Ó nei, draugakastalinn — hrókurinn minn fór! 👻🏰🥺', 'Oh no, my haunted tower — my Rook is gone! 👻🏰🥺'],
    ],
    gotPiece: [
      ['Bú! Ég náði kalli! Vona að ég hafi ekki hrætt þig, {name}! 👻😳', 'Boo! I got a piece! Hope I did not scare you, {name}! 👻😳'],
    ],
    botCheck: [
      ['Búúú... skák! Fyrirgefðu! 👻', 'Booo... check! Sorry! 👻'],
    ],
    botLose: [
      ['Þú vannst, {name}! Enginn draugur getur hrætt þig! 👻🥰', 'You won, {name}! No ghost can scare you! 👻🥰'],
    ],
  },

  steindor: {
    start: [
      ['BOMM! Steinn Steindór stendur fastur eins og klettur, {name}!! 🗿', 'BOOM! Rocky Stone stands solid as a boulder, {name}!! 🗿'],
      ['Í þúsund ár hef ég staðið hér — enginn hreyfir mig! 🗿⚔️', 'For a thousand years I have stood here — nobody moves me! 🗿⚔️'],
    ],
    idle: [
      ['*ryk fellur af borðinu* Klettahörð vörn! 🗿', '*stone dust falls* Rock-solid defense! 🗿'],
      ['Steinn brotnar ekki auðveldlega, {name}! 🗿', 'Stone does not crack easily, {name}! 🗿'],
      ['Þungt skref... DÚNK! 🗿', 'Heavy step... THUNK! 🗿'],
      ['Öld eftir öld... og nú þessi leikur! 🗿🎭', 'Century after century... and now this move! 🗿🎭'],
    ],
    lostPiece: [
      ['KRASS!! Þú braust stein af mér!! 🗿😱', 'CRACK!! You chipped a stone off me!! 🗿😱'],
    ],
    lostQueen: [
      ['JARÐSKJÁLFTI!! Drottningin mín hrundi í möl, {name}!! 🗿👑😭', 'EARTHQUAKE!! My Queen crumbled to pebbles, {name}!! 🗿👑😭'],
    ],
    lostRook: [
      ['STEINTURNINN MINN BROTNAÐI!! 🗿🏰😡', 'MY STONE ROOK SHATTERED!! 🗿🏰😡'],
    ],
    gotPiece: [
      ['KRAMDI HANN EINS OG SMÁSTEIN! 🗿😈', 'CRUSHED LIKE A PEBBLE! 🗿😈'],
    ],
    botCheck: [
      ['KLETTASKÁK, {name}!! 🗿🔥', 'BOULDER CHECK, {name}!! 🗿🔥'],
    ],
    botLose: [
      ['Ég molna í sundur, {name}... þú ert harðari en granít! 🗿🎉', 'I crumble apart, {name}... you are tougher than granite! 🗿🎉'],
    ],
  },

  skuli: {
    start: [
      ['*birtist úr skugganum* Hæ, {name}! Skuggi Skúli er mættur! 🥷', '*appears from the shadows* Hi, {name}! Shadow Sam has arrived! 🥷'],
      ['Hljóðlaus eins og skuggi, hraður eins og vindur! 🥷✨', 'Silent as a shadow, swift as the wind! 🥷✨'],
    ],
    idle: [
      ['*hverfur í reyk og birtist aftur* Gaman að tefla, {name}! 🥷💨', '*vanishes in smoke and reappears* Fun game, {name}! 🥷💨'],
      ['Ninja-hugleiðsla... hmm, þessi leikur! 🥷', 'Ninja focus... hmm, this move! 🥷'],
      ['Sástu hversu hljóðlega ég færði kallinn? 🥷😄', 'Did you see how silently I moved that piece? 🥷😄'],
      ['Skugga-taktík í gangi! 🥷', 'Shadow tactics in motion! 🥷'],
    ],
    lostPiece: [
      ['Úff! Þú sást í gegnum reykskýið mitt, {name}! 🥷😮', 'Whoa! You saw right through my smoke bomb, {name}! 🥷😮'],
    ],
    lostQueen: [
      ['NEI!! Ninja-drottningin mín!! Flott hjá þér, {name}! 🥷👑😭', 'NO!! My Ninja Queen!! Great move, {name}! 🥷👑😭'],
    ],
    lostRook: [
      ['Hrókurinn minn hvarf í reyk! 🥷🏰', 'My Rook vanished in smoke! 🥷🏰'],
    ],
    gotPiece: [
      ['SVÚSS! Ninja-stuldur! 🥷😋', 'SWISH! Ninja snatch! 🥷😋'],
    ],
    botCheck: [
      ['SKUGGASKÁK, {name}! 🥷👀', 'SHADOW CHECK, {name}! 🥷👀'],
    ],
    botLose: [
      ['*hneigir sig virðulega* Þú ert sönn skákninja, {name}! 🥷🎉', '*bows respectfully* You are a true chess ninja, {name}! 🥷🎉'],
    ],
  },

  benni: {
    start: [
      ['Humph! Skjöldurinn er uppi — Benni biskup er tilbúinn, {name}! 🛡️', 'Hmph! Shield is up — Ben Bishop is ready, {name}! 🛡️'],
      ['Skálínurnar eru mínar! Komdu bara! 🛡️', 'The diagonals belong to me! Bring it on! 🛡️'],
    ],
    idle: [
      ['Á ská, alltaf á ská! 📐🛡️', 'Diagonally, always diagonally! 📐🛡️'],
      ['*slær í skjöldinn* Vörnin mín er þétt, {name}! 🛡️', '*taps his shield* My defense is tight, {name}! 🛡️'],
      ['Passaðu skálínurnar þínar... 😠🛡️', 'Watch your diagonals... 😠🛡️'],
      ['Þetta verður ekki auðvelt að brjóta! 🛡️', 'This will not be easy to break! 🛡️'],
    ],
    lostPiece: [
      ['HEY! Þú slóst í gegnum skjöldinn minn! 🛡️😠', 'HEY! You broke through my shield! 🛡️😠'],
    ],
    lostQueen: [
      ['NEEEI!! Drottningin mín!! Skjöldurinn brast, {name}!! 🛡️👑😡', 'NOOO!! My Queen!! My shield shattered, {name}!! 🛡️👑😡'],
    ],
    lostRook: [
      ['Hrókurinn minn! Hver opnaði hliðið?! 🛡️🏰😤', 'My Rook! Who opened the gate?! 🛡️🏰😤'],
    ],
    gotPiece: [
      ['Á ská og beint í mark! Mitt! 🛡️😏', 'Diagonally right on target! Mine! 🛡️😏'],
    ],
    botCheck: [
      ['SKÁK! Skjöldurinn getur ekki varið þig núna, {name}! 🛡️😈', 'CHECK! No shield can save you now, {name}! 🛡️😈'],
    ],
    botLose: [
      ['Grrr... þú braust vörnina mína, {name}! Vel barist! 🛡️😤', 'Grrr... you broke my defense, {name}! Well fought! 🛡️😤'],
    ],
  },

  // ===== REALM 3: KASTALINN (THE CASTLE) =====
  solvi: {
    start: [
      ['Á vörn, {name}! Sverð-Sölvi kastar hanskann! 🤺😎', 'En garde, {name}! Sam Swordsman throws down the gauntlet! 🤺😎'],
      ['Sverðið mitt er sneggra en augað! 🤺✨', 'My sword is faster than the eye! 🤺✨'],
    ],
    idle: [
      ['Sving, svang! Glæsileg skylming, {name}! 🤺', 'Swish, clang! Fine fencing, {name}! 🤺'],
      ['Touché? Nei, ekki enn! 😎🤺', 'Touché? Not yet! 😎🤺'],
      ['Þú þarft hraðara sverð en þetta! 🤺😏', 'You will need a faster blade than that! 🤺😏'],
      ['*snýr sverðinu í hring* Of létt! 🤺', '*twirls sword* Too easy! 🤺'],
    ],
    lostPiece: [
      ['Touché! Ókei, þú náðir einu höggi, {name}! 🤺', 'Touché! Okay, you landed one hit, {name}! 🤺'],
    ],
    lostQueen: [
      ['HVAÐ?! Drottningin mín?! Sverðið mitt datt næstum, {name}! 🤺👑😳', 'WHAT?! My Queen?! I almost dropped my sword, {name}! 🤺👑😳'],
    ],
    lostRook: [
      ['Hrókurinn minn! Nú skylmist ég af fullum krafti! 🤺🏰', 'My Rook! Now I fence at full power! 🤺🏰'],
    ],
    gotPiece: [
      ['TOUCHÉ!! Beint í mark! 🤺😎', 'TOUCHÉ!! Direct hit! 🤺😎'],
    ],
    botCheck: [
      ['Sverðs-SKÁK, {name}! 🤺😏', 'Sword CHECK, {name}! 🤺😏'],
    ],
    botLose: [
      ['*lyftir sverðinu í kveðju* Þú ert meistaraskylmingamaður, {name}! 🤺👏', '*salutes with sword* You are a master fencer, {name}! 🤺👏'],
    ],
  },

  birna: {
    start: [
      ['Hæ, {name}... boginn minn er spenntur! Gangi þér vel! 🏹', 'Hi, {name}... my bow is drawn! Good luck! 🏹'],
      ['Ég miða vandlega yfir allt borðið... 🏹✨', 'I aim carefully across the whole board... 🏹✨'],
    ],
    idle: [
      ['*miðar með ör* Hmm, er þessi reitur í miðjunni? 🏹', '*aims an arrow* Hmm, is that square a bullseye? 🏹'],
      ['Vonandi hitti ég ekki skakkt, {name}... 🏹', 'Hope I do not miss the target, {name}... 🏹'],
      ['Fjöður á streng, hugur á borði! 🏹', 'Arrow on string, mind on the board! 🏹'],
      ['Þú færir þig svo snöggt að erfitt er að miða! 🏹', 'You move so fast it is hard to aim! 🏹'],
    ],
    lostPiece: [
      ['Æi, örin mín klikkaði! 🏹🥺', 'Aww, my arrow missed! 🏹🥺'],
    ],
    lostQueen: [
      ['Ó NEI!! Drottningin mín, {name}!! Bogastrengurinn slitnaði!! 🏹👑😭', 'OH NO!! My Queen, {name}!! My bowstring snapped!! 🏹👑😭'],
    ],
    lostRook: [
      ['Hrókurinn minn! Skotmarkið mitt hrundi! 🏹🏰🥺', 'My Rook! My target tower fell! 🏹🏰🥺'],
    ],
    gotPiece: [
      ['BÚMM! Beint í miðju skotmarksins! Sorrí, {name}! 🏹🎯', 'BULLSEYE! Right in the center! Sorry, {name}! 🏹🎯'],
    ],
    botCheck: [
      ['Ör í átt að kónginum — skák, {name}! 🏹', 'Arrow headed for the King — check, {name}! 🏹'],
    ],
    botLose: [
      ['Þú hittir beint í mark, {name}! Frábær sigur! 🏹🎯🥰', 'You hit the bullseye, {name}! Awesome win! 🏹🎯🥰'],
    ],
  },

  reynir: {
    start: [
      ['KLAPP KLAPP KLAPP! Riddarinn Reynir ríður inn á völlinn, {name}!! 🏇⚔️', 'CLIP CLOP CLIP CLOP! Sir Rex rides onto the field, {name}!! 🏇⚔️'],
      ['Í nafni kastalans — fram til orrustu!! 🏇🏰', 'In the name of the castle — charge into battle!! 🏇🏰'],
    ],
    idle: [
      ['*hesturinn hneggjar* Híííha! Hvert skal ríða næst, {name}?! 🏇', '*horse neighs* Neigh! Where shall we ride next, {name}?! 🏇'],
      ['Einn riddari hoppar yfir veggi og garða! 🏇', 'A true knight leaps over walls and fences! 🏇'],
      ['Í L-laga stökki til sigurs!! 🏇✨', 'In an L-shaped leap to victory!! 🏇✨'],
      ['Hvílík riddaramennska á þessu borði! 🏇🎭', 'What chivalry upon this board! 🏇🎭'],
    ],
    lostPiece: [
      ['ÚFF! Skjöldurinn minn glamrar! 🏇😱', 'OOF! My armour clangs! 🏇😱'],
    ],
    lostQueen: [
      ['NEEEI!! Drottning ríkisins er fallin!! Hvílík sorg, {name}!! 🏇👑😭', 'NOOO!! The Queen of the realm has fallen!! What sorrow, {name}!! 🏇👑😭'],
    ],
    lostRook: [
      ['Kastalaturninn minn — hrókurinn féll!! 🏇🏰😱', 'My castle tower — the Rook has fallen!! 🏇🏰😱'],
    ],
    gotPiece: [
      ['FRAM Á VIÐ!! Riddarinn náði bráð! 🏇😈', 'CHARGE!! The knight claimed a prize! 🏇😈'],
    ],
    botCheck: [
      ['RIDDARA-SKÁK, {name}!! Híííha! 🏇🔥', 'KNIGHTLY CHECK, {name}!! Neigh! 🏇🔥'],
    ],
    botLose: [
      ['Ég beygi kné fyrir þér, {name} — þú ert sönn riddarahetja! 🏇👑', 'I kneel before you, {name} — you are a true knightly hero! 🏇👑'],
    ],
  },

  haukur: {
    start: [
      ['Stans! Hermaðurinn Haukur á vakt — en alltaf til í skák, {name}! 💂😄', 'Halt! Harry Guard on duty — always ready for chess, {name}! 💂😄'],
      ['*stendur teinréttur* Hæ, {name}! Eigum við að marsera af stað? 💂', '*stands tall* Hi, {name}! Shall we march right in? 💂'],
    ],
    idle: [
      ['Einn, tveir, einn, tveir — fram á borðið! 💂', 'Left, right, left, right — march across the board! 💂'],
      ['Kastalavörðurinn sefur aldrei á verðinum, {name}! 💂😊', 'The castle guard never sleeps on duty, {name}! 💂😊'],
      ['Stóri loðhatturinn minn er alveg kyrr! 💂', 'My tall fuzzy hat did not even wobble! 💂'],
      ['Frábær hernaðarlist hjá þér, {name}! 💂😄', 'Great strategy from you, {name}! 💂😄'],
    ],
    lostPiece: [
      ['Úbbs! Einn hermaður úr vaktinni farinn! 💂😮', 'Oops! One guard off duty! 💂😮'],
    ],
    lostQueen: [
      ['HERKALL!! Þú tókst drottninguna mína, {name}!! 💂👑😭', 'SOUND THE ALARM!! You took my Queen, {name}!! 💂👑😭'],
    ],
    lostRook: [
      ['Varðturninn — hrókurinn minn féll! Flott sókn! 💂🏰', 'The watchtower — my Rook fell! Great attack! 💂🏰'],
    ],
    gotPiece: [
      ['Handtekinn! Ég náði kalli! 💂😄', 'Arrested! I captured a piece! 💂😄'],
    ],
    botCheck: [
      ['STANS! SKÁK, {name}! 💂👀', 'HALT! CHECK, {name}! 💂👀'],
    ],
    botLose: [
      ['*heilsar að hermannasið* Þú vannst vörðinn, {name}! Glæsilegt! 💂🎉', '*salutes* You beat the guard, {name}! Splendid! 💂🎉'],
    ],
  },

  tomas: {
    start: [
      ['Turn-Tómas sér yfir allan kastalann, {name}. Komdu! 🗼', 'Tower Tim overlooks the whole castle, {name}. Come on! 🗼'],
      ['Beinar línur, engin vitleysa! 🗼', 'Straight lines, no nonsense! 🗼'],
    ],
    idle: [
      ['Hér uppi í turninum er kalt og skýrt útsýni, {name}. 🗼', 'Up here in the tower the view is crisp and clear, {name}. 🗼'],
      ['Beint áfram eða beint til hliðar — þannig virka turnar! 🗼', 'Straight ahead or straight sideways — that is how towers roll! 🗼'],
      ['Humph. Reyndu bara að komast upp í turninn minn! 🗼', 'Hmph. Just try climbing my tower! 🗼'],
      ['Þetta er traust eins og múrsteinn! 🗼', 'Solid as brickwork! 🗼'],
    ],
    lostPiece: [
      ['HEY! Þú losaðir stein úr turninum mínum! 🗼😠', 'HEY! You knocked a brick off my tower! 🗼😠'],
    ],
    lostQueen: [
      ['NEEEI!! Drottningin mín!! Allur turninn nötrar, {name}!! 🗼👑😡', 'NOOO!! My Queen!! The whole tower is shaking, {name}!! 🗼👑😡'],
    ],
    lostRook: [
      ['HRÓKURINN MINN?! Að taka turn frá Turn-Tómasi er dónaskapur!! 🗼🏰😡', 'MY ROOK?! Taking a tower from Tower Tim is outrageous!! 🗼🏰😡'],
    ],
    gotPiece: [
      ['Beint niður línuna — MITT! 🗼😏', 'Straight down the file — MINE! 🗼😏'],
    ],
    botCheck: [
      ['TURN-SKÁK, {name}! 🗼😈', 'TOWER CHECK, {name}! 🗼😈'],
    ],
    botLose: [
      ['Grrr... turninn minn féll fyrir þér, {name}! 🗼😤', 'Grrr... my tower fell to you, {name}! 🗼😤'],
    ],
  },

  petur: {
    start: [
      ['Velkomin í höllina, {name}! Prins Pétur tapar aldrei! 🤴😎', 'Welcome to the palace, {name}! Prince Peter never loses! 🤴😎'],
      ['Kórónan mín glansar — og skákin mín líka! 🤴✨', 'My crown shines — and so does my chess! 🤴✨'],
    ],
    idle: [
      ['*réttir við gullkórónuna* Konunglegur leikur, er það ekki, {name}? 🤴✨', '*adjusts golden crown* A royal move, is it not, {name}? 🤴✨'],
      ['Prinsar hugsa ekki — þeir vita bara! 😎🤴', 'Princes do not think — they just know! 😎🤴'],
      ['Ertu viss um að þú viljir skora á sjálfan prinsinn? 🤴😏', 'Are you sure you want to challenge the prince himself? 🤴😏'],
      ['Þetta er konungleg skemmtun! 🤴', 'This is royal entertainment! 🤴'],
    ],
    lostPiece: [
      ['Pff, hirðin mín á nóg af fleiri köllum! 🤴', 'Pfft, my royal court has plenty more pieces! 🤴'],
    ],
    lostQueen: [
      ['HVAÐ?! Drottningin mín?! Kórónan mín skekktist, {name}!! 🤴👑😳', 'WHAT?! My Queen?! My crown went crooked, {name}!! 🤴👑😳'],
    ],
    lostRook: [
      ['Hrókurinn minn! Hver sagði þér að taka kastalaturninn?! 🤴🏰', 'My Rook! Who told you to take the palace tower?! 🤴🏰'],
    ],
    gotPiece: [
      ['Konunglegur skattur! Takk, {name}! 🤴😎', 'Royal tax! Thank you, {name}! 🤴😎'],
    ],
    botCheck: [
      ['Hneigðu þig — konungleg SKÁK, {name}! 🤴', 'Bow down — royal CHECK, {name}! 🤴'],
    ],
    botLose: [
      ['Hvað?! Þú sigraðir prinsinn, {name}?! Þú átt skilið gullkórónu! 🤴👏', 'What?! You beat the prince, {name}?! You deserve a golden crown! 🤴👏'],
    ],
  },

  perla: {
    start: [
      ['Halló, {name}! Prinsessa Perla býður þér í skák í höllinni! 👸✨', 'Hello, {name}! Princess Pearl welcomes you to palace chess! 👸✨'],
      ['Vertu góður við mig — en ég tefli líka vel! 👸', 'Be kind to me — though I play well too! 👸'],
    ],
    idle: [
      ['*brosir blítt* Þetta er falleg skák, {name}! 👸✨', '*smiles kindly* This is a lovely game, {name}! 👸✨'],
      ['Drottningin er uppáhaldsmaðurinn minn á borðinu! 👸', 'The Queen is my favourite piece on the board! 👸'],
      ['Hmm... hvað myndi sönn prinsessa leika núna? 👸', 'Hmm... what would a true princess play now? 👸'],
      ['Þú ert svo kurteis og sterkur andstæðingur, {name}! 👸', 'You are such a polite and strong opponent, {name}! 👸'],
    ],
    lostPiece: [
      ['Æi, ein af perlunum mínum — nei, köllunum mínum! 👸🥺', 'Oh no, one of my pearls — I mean pieces! 👸🥺'],
    ],
    lostQueen: [
      ['Ó NEI!! Drottningin mín, {name}!! Kórónan mín!! 👸👑😭', 'OH NO!! My Queen, {name}!! My crown!! 👸👑😭'],
    ],
    lostRook: [
      ['Æi, kastalaturninn — hrókurinn minn féll! 👸🏰🥺', 'Aww, my castle tower — my Rook fell! 👸🏰🥺'],
    ],
    gotPiece: [
      ['Úbbs, ég náði einum! Fyrirgefðu, {name}! 👸😳', 'Oops, I got one! Sorry, {name}! 👸😳'],
    ],
    botCheck: [
      ['Afsakaðu, {name}... skák! 👸✨', 'Excuse me, {name}... check! 👸✨'],
    ],
    botLose: [
      ['Þú vannst höllina, {name}! Til hamingju! 👸🎉🥰', 'You won the palace, {name}! Congratulations! 👸🎉🥰'],
    ],
  },

  halla: {
    start: [
      ['Halla hrókur stendur vörð um kastalann, {name}!! Enginn fer framhjá! 🏰⚔️', 'Hannah Rook guards the castle, {name}!! None shall pass! 🏰⚔️'],
      ['Kastalamúrarnir standa þéttir í dag! 🏰', 'The castle walls stand strong today! 🏰'],
    ],
    idle: [
      ['Múrarnir mínir hreyfast ekki um þumlung, {name}! 🏰', 'My walls do not budge an inch, {name}! 🏰'],
      ['*lúðrar hljóma frá kastalanum* Orrustan harðnar! 🏰🎺', '*trumpets blast from the castle* The battle intensifies! 🏰🎺'],
      ['Hrókur á opinni línu — það er sannur kraftur! 🏰', 'A Rook on an open file — that is true power! 🏰'],
      ['Hvílík umsátur um borðið! 🏰🎭', 'What a siege upon this board! 🏰🎭'],
    ],
    lostPiece: [
      ['ÁRÁS Á MÚRANA!! Einn vörður féll! 🏰😱', 'ATTACK ON THE WALLS!! A guard has fallen! 🏰😱'],
    ],
    lostQueen: [
      ['NEEEI!! Drottning kastalans er fallin, {name}!! 🏰👑😭', 'NOOO!! The Queen of the castle has fallen, {name}!! 🏰👑😭'],
    ],
    lostRook: [
      ['HRÓKURINN MINN?! Þú reifst niður sjálfan kastalann, {name}!! 🏰😱😡', 'MY ROOK?! You tore down the castle itself, {name}!! 🏰😱😡'],
    ],
    gotPiece: [
      ['Kastalinn sigrar! Enn einn í dýflissuna! 🏰😈', 'The castle prevails! Another one to the dungeon! 🏰😈'],
    ],
    botCheck: [
      ['KASTALASKÁK, {name}!! 🏰🔥', 'CASTLE CHECK, {name}!! 🏰🔥'],
    ],
    botLose: [
      ['Kastalinn er fallinn... hliðin opnast fyrir þér, {name}! 🏰🎉', 'The castle has fallen... the gates open for you, {name}! 🏰🎉'],
    ],
  },

  soley: {
    start: [
      ['Klipp klapp! Sporðdreka-Sóley er tilbúin, {name} — passaðu halann! 🦂😄', 'Snip snap! Sally Scorpion is ready, {name} — watch the tail! 🦂😄'],
      ['Úr eyðimörkinni beint á skákborðið! 🦂🏜️', 'From the desert straight to the chessboard! 🦂🏜️'],
    ],
    idle: [
      ['*smellir klónum* Klipp, klapp! Hvert fer ég næst? 🦂', '*clicks pincers* Snip, snap! Where do I go next? 🦂'],
      ['Ég elska heitan sand og heita skák, {name}! 🦂☀️', 'I love warm sand and fiery chess, {name}! 🦂☀️'],
      ['Halinn er tilbúinn ef þú skilur mann eftir! 🦂😊', 'My tail is ready if you leave a piece behind! 🦂😊'],
      ['Þetta er frábær skák, {name}! 🦂', 'This is a great game, {name}! 🦂'],
    ],
    lostPiece: [
      ['Klapp! Úps, þú náðir mér á undan klónum mínum! 🦂😮', 'Snap! Oops, you beat my pincers! 🦂😮'],
    ],
    lostQueen: [
      ['ÆI NEI!! Eyðimerkur-drottningin mín, {name}!! 🦂👑😭', 'OH NO!! My Desert Queen, {name}!! 🦂👑😭'],
    ],
    lostRook: [
      ['Úff! Sandkastalinn — hrókurinn minn hrundi! 🦂🏰', 'Oof! My sandcastle — my Rook crumbled! 🦂🏰'],
    ],
    gotPiece: [
      ['KLIPP KLAPP! Klærnar mínar náðu einum! 🦂😋', 'SNIP SNAP! My pincers caught one! 🦂😋'],
    ],
    botCheck: [
      ['SPORÐDREKA-SKÁK, {name}! 🦂👀', 'SCORPION CHECK, {name}! 🦂👀'],
    ],
    botLose: [
      ['Þú vannst, {name}! Ég graf mig undir sandinn í smá hvíld! 🦂🏜️🎉', 'You won, {name}! I will burrow under the sand for a quick rest! 🦂🏜️🎉'],
    ],
  },

  // ===== REALM 4: DREKAHELLIRINN (DRAGON CAVE) =====
  hrafn: {
    start: [
      ['Dömm-dömm... dömm-dömm... Hákarla-Hrafn er kominn í vatnið, {name}! 🦈', 'Dun-dun... dun-dun... Shane Shark is in the water, {name}! 🦈'],
      ['Passaðu kallana þína — hákarlar eru alltaf svangir! 🦈', 'Watch your pieces — sharks are always hungry! 🦈'],
    ],
    idle: [
      ['*ugginn sker vatnið* Dömm-dömm, {name}... 🦈🌊', '*fin slices the water* Dun-dun, {name}... 🦈🌊'],
      ['Ég finn lykt af óvörðum kalli! 🦈😠', 'I smell an undefended piece! 🦈😠'],
      ['Tennurnar mínar eru beittar í dag! 🦈', 'My teeth are sharp today! 🦈'],
      ['Syndi hring eftir hring um kónginn þinn... 🦈🌊', 'Circling round and round your King... 🦈🌊'],
    ],
    lostPiece: [
      ['GRRR! Enginn bítur hákarlinn til baka! 🦈😠', 'GRRR! Nobody bites the shark back! 🦈😠'],
    ],
    lostQueen: [
      ['SJÁVARÖSKUR!! Þú tókst drottninguna mína, {name}!! 🦈👑😡', 'OCEAN ROAR!! You took my Queen, {name}!! 🦈👑😡'],
    ],
    lostRook: [
      ['SPLAT! Hrókurinn minn sökk á hafsbotn! 🦈🏰😤', 'SPLASH! My Rook sank to the ocean floor! 🦈🏰😤'],
    ],
    gotPiece: [
      ['GLÚBB!! Hákarlinn gleypti einn bita! 🦈😏', 'CHOMP!! The shark swallowed a bite! 🦈😏'],
    ],
    botCheck: [
      ['HÁKARLA-SKÁK, {name}! Ugginn nálgast! 🦈😈', 'SHARK CHECK, {name}! The fin is closing in! 🦈😈'],
    ],
    botLose: [
      ['Grrr... þú syntir frá hákarlinum, {name}! Vel gert! 🦈🌊', 'Grrr... you outswam the shark, {name}! Well done! 🦈🌊'],
    ],
  },

  eirikur: {
    start: [
      ['WHOOSH!! Eldur Eiríkur brennir yfir borðið, {name}! Ertu með slökkvitæki? 🔥😎', 'WHOOSH!! Blaze burns across the board, {name}! Got a fire extinguisher? 🔥😎'],
      ['Nú hitnar í kolunum! Eigum við að taka eldfima skák? 🔥', 'Things are heating up! Ready for a fiery game? 🔥'],
    ],
    idle: [
      ['*neistar fljúga* Hitastigið hækkar, {name}! 🔥😎', '*sparks fly* The temperature is rising, {name}! 🔥😎'],
      ['Ertu farinn að svitna í hitanum? 😏🔥', 'Starting to sweat in the heat? 😏🔥'],
      ['Eldheitir leikir — bara hjá mér! 🔥', 'Red-hot moves — only from me! 🔥'],
      ['Þetta borð logar af spennu! 🔥✨', 'This board is on fire with excitement! 🔥✨'],
    ],
    lostPiece: [
      ['Pff! Það slökkti ekki einu sinni einn neista! 🔥', 'Pfft! That did not even put out a single spark! 🔥'],
    ],
    lostQueen: [
      ['HVSSS!! Drottningin mín?! Þú helltir vatni yfir eldinn, {name}!! 🔥👑😳', 'HISSS!! My Queen?! You poured water on my fire, {name}!! 🔥👑😳'],
    ],
    lostRook: [
      ['Hrókurinn minn brann upp! Ókei, nú kyndi ég upp í hæsta hita! 🔥🏰', 'My Rook burned down! Okay, turning up the heat to max! 🔥🏰'],
    ],
    gotPiece: [
      ['BÚMM! Ristaður og klár! 🔥😎', 'BOOM! Roasted and toasted! 🔥😎'],
    ],
    botCheck: [
      ['ELD-SKÁK, {name}! Passaðu að brenna þig ekki! 🔥', 'FIRE CHECK, {name}! Do not get burned! 🔥'],
    ],
    botLose: [
      ['Púff... þú slökktir í mér, {name}! Þvílík snilld! 🔥💧👏', 'Puff... you put out my flame, {name}! So cool! 🔥💧👏'],
    ],
  },

  draumey: {
    start: [
      ['*púar litlu reykskýi* Velkomin í hellinn, {name}... ég er Drekadrottning Draumey! 🐉✨', '*puffs a tiny smoke cloud* Welcome to the cave, {name}... I am Queen Draco! 🐉✨'],
      ['Drekar elska gull — og snjalla skákmenn! 🐉', 'Dragons love gold — and clever chess players! 🐉'],
    ],
    idle: [
      ['*blakar drekavængjunum rólega* Þetta er spennandi, {name}... 🐉', '*flaps dragon wings softly* This is exciting, {name}... 🐉'],
      ['Gullfjallið mitt glóir á meðan við teflum! 🐉✨', 'My pile of gold sparkles while we play! 🐉✨'],
      ['Vá, þú þorir að mæta sjálfum drekanum, {name}! 🐉', 'Wow, you dare face a real dragon, {name}! 🐉'],
      ['*litlir neistar úr nösunum* Hmm, hvert á ég að fara? 🐉🔥', '*tiny sparks from nostrils* Hmm, where should I go? 🐉🔥'],
    ],
    lostPiece: [
      ['Úff... drekahreistrið mitt fann fyrir því! 🐉🥺', 'Oof... my dragon scales felt that! 🐉🥺'],
    ],
    lostQueen: [
      ['Ó NEI!! Drekadrottningin missti drottninguna sína, {name}!! 🐉👑😭', 'OH NO!! The Dragon Queen lost her Queen, {name}!! 🐉👑😭'],
    ],
    lostRook: [
      ['Drekaturninn — hrókurinn minn hrundi! 🐉🏰🥺', 'My dragon tower — my Rook fell! 🐉🏰🥺'],
    ],
    gotPiece: [
      ['Úbbs, einn kall í drekasafnið! Sorrí, {name}! 🐉😳', 'Oops, one piece for the dragon hoard! Sorry, {name}! 🐉😳'],
    ],
    botCheck: [
      ['*púff* Drekaskák, {name}! Passaðu kónginn! 🐉🔥', '*puff* Dragon check, {name}! Guard your King! 🐉🔥'],
    ],
    botLose: [
      ['Þú vannst drekadrottninguna, {name}! Þú ert sannur drekabani! 🐉👑🥰', 'You beat the Dragon Queen, {name}! You are a true dragon champion! 🐉👑🥰'],
    ],
  },

  mani: {
    start: [
      ['MÚHAHAHA!! Hrollur hinn ógurlegi bíður þín, {name}!! Skuggarnir vaka!! 👹🔥', 'MUHAHAHA!! Dread the Dreadful awaits you, {name}!! The shadows awaken!! 👹🔥'],
      ['Enginn hefur sigrað Skuggakónginn — og þú verður ekki sá fyrsti, {name}!! 👹⚔️', 'Nobody has beaten the Shadow King — and you will not be first, {name}!! 👹⚔️'],
    ],
    idle: [
      ['Múhahaha! Ég vissi að þú myndir leika þessu, {name} — ég er með plan! 👹', 'Muhahaha! I knew you would play that, {name} — I have a plan! 👹'],
      ['Skuggarnir breiðast yfir borðið! 👹🌑', 'The shadows spread across the board! 👹🌑'],
      ['*hlær kuldalega* Heldurðu virkilega að þú náir að stöðva Hroll?! 👹', '*laughs coldly* Do you really think you can stop Dread?! 👹'],
      ['Jörðin skelfur undir leikjum mínum!! 👹🎭', 'The earth trembles beneath my moves!! 👹🎭'],
    ],
    lostPiece: [
      ['HROLLUR VERÐUR EKKI ÁNÆGÐUR MEÐ ÞETTA, {name}!! 👹😱', 'DREAD IS NOT HAPPY ABOUT THIS, {name}!! 👹😱'],
    ],
    lostQueen: [
      ['NEEEEI!!! SKUGGADROTTNINGIN MÍN!! {name}, ÞÚ SKALT SJÁ EFTIR ÞESSU!! 👹👑🤬', 'NOOOO!!! MY SHADOW QUEEN!! {name}, YOU WILL REGRET THIS!! 👹👑🤬'],
    ],
    lostRook: [
      ['SKUGGATURNINN MINN HRYNUR!! EN ÉG Á PLAN B, {name}!! 👹🏰😡', 'MY SHADOW TOWER FALLS!! BUT I HAVE PLAN B, {name}!! 👹🏰😡'],
    ],
    gotPiece: [
      ['MÚHAHAHA!! Skuggarnir gleyptu kallinn þinn, {name}!! 👹😈', 'MUHAHAHA!! The shadows swallowed your piece, {name}!! 👹😈'],
    ],
    botCheck: [
      ['SKUGGASKÁK, {name}!! NÚ ER ÚTI UM ÞIG!! 👹🔥', 'SHADOW CHECK, {name}!! NOW YOU ARE DOOMED!! 👹🔥'],
    ],
    playerCheck: [
      ['SKÁK Á SJÁLFAN HROLL?! Hvernig dirfist þú, {name}?! 👹😳', 'CHECK AGAINST DREAD HIMSELF?! How dare you, {name}?! 👹😳'],
    ],
    botWin: [
      ['MÚHAHAHA! MÁT! Skuggakóngurinn ríkir enn, {name}! Reyndu aftur! 👹👑', 'MUHAHAHA! CHECKMATE! The Shadow King still rules, {name}! Try again! 👹👑'],
    ],
    botLose: [
      ['NEEEI!! ÉG ER SIGRAÐUR!! Skuggarnir leysast upp... þú ert ótrúleg hetja, {name}!! 👹💥🎉', 'NOOO!! I AM DEFEATED!! The shadows vanish... you are an incredible hero, {name}!! 👹💥🎉'],
    ],
  },

  hjalti: {
    start: [
      ['Góðan dag, {name}! Hershöfðinginn Hjalti heilsar — eigum við að tefla? 🎖️😄', 'Good day, {name}! General Gus salutes — ready for grand strategy? 🎖️😄'],
      ['Allar sveitir á sínum stað! Fram í skákina! 🎖️⚔️', 'All troops in position! Forward into chess! 🎖️⚔️'],
    ],
    idle: [
      ['*skoðar herkortið* Athyglisverð staða, {name}! 🎖️🗺️', '*studies the battle map* Interesting position, {name}! 🎖️🗺️'],
      ['Góður herforingi hugsar þrjá leiki fram í tímann! 🎖️', 'A good general thinks three moves ahead! 🎖️'],
      ['Allir menn vinna saman eins og eitt lið! 🎖️😊', 'Every piece works together as one team! 🎖️😊'],
      ['Flott hernaðaráætlun hjá þér, {name}! 🎖️😄', 'Fine battle plan from you, {name}! 🎖️😄'],
    ],
    lostPiece: [
      ['Vel spilað, {name}! Ég þarf að breyta heráætluninni! 🎖️😮', 'Well played, {name}! I need to update my battle plan! 🎖️😮'],
    ],
    lostQueen: [
      ['ÚFF!! Yfirforinginn — drottningin mín féll, {name}!! Glæsileg sókn! 🎖️👑😭', 'WHOA!! My commander — my Queen fell, {name}!! Brilliant attack! 🎖️👑😭'],
    ],
    lostRook: [
      ['Fallbyssan mín — hrókurinn fór! Vel gert, {name}! 🎖️🏰', 'My heavy cannon — my Rook is gone! Well done, {name}! 🎖️🏰'],
    ],
    gotPiece: [
      ['Herbragðið gekk upp! Ég náði kalli! 🎖️😄', 'The manoeuvre worked! I captured a piece! 🎖️😄'],
    ],
    botCheck: [
      ['ÁRÁS Á KÓNGINN — SKÁK, {name}! 🎖️👀', 'ATTACK ON THE KING — CHECK, {name}! 🎖️👀'],
    ],
    botLose: [
      ['*heilsar þér með heiðursmerki* Þú ert sjálfur hershöfðingi skákarinnar, {name}! 🎖️🎉', '*awards you a medal* You are the true general of chess, {name}! 🎖️🎉'],
    ],
  },

  elmar: {
    start: [
      ['*skiptir um lit* Sástu mig, {name}? Eðlu-Elmar er klár! 🦎', '*changes colour* Did you spot me, {name}? Elmo Lizard is ready! 🦎'],
      ['Á hlýjum steini hugsa ég skarpast. Byrjum! 🦎☀️', 'On a warm rock I think sharpest. Let us begin! 🦎☀️'],
    ],
    idle: [
      ['*skiptir um lit eins og kameljón* Feluleikur á borðinu, {name}! 🦎', '*changes colour like a chameleon* Hide-and-seek on the board, {name}! 🦎'],
      ['*stendur alveg grafkyrr* ...og svo SKÝT ÉG LEIK! 🦎', '*stands completely still* ...and then I STRIKE! 🦎'],
      ['Humph. Ekki stíga á halann minn! 🦎😠', 'Hmph. Do not step on my tail! 🦎😠'],
      ['Eðluaugu horfa í tvær áttir í einu! 🦎', 'Lizard eyes look two ways at once! 🦎'],
    ],
    lostPiece: [
      ['HEY! Þú kipptir í halann minn! ...en hann vex aftur! 🦎😠', 'HEY! You pulled my tail! ...good thing it grows back! 🦎😠'],
    ],
    lostQueen: [
      ['NEEEI!! Drottningin mín!! Ég verð eldrauður af reiði, {name}!! 🦎👑😡', 'NOOO!! My Queen!! I am turning bright red with anger, {name}!! 🦎👑😡'],
    ],
    lostRook: [
      ['Hrókurinn minn!! Hvar faldi ég mig?! 🦎🏰😤', 'My Rook!! Where was my camouflage?! 🦎🏰😤'],
    ],
    gotPiece: [
      ['SVIPP! Eins hratt og eðlutunga! 🦎😏', 'ZAP! Fast as a lizard tongue! 🦎😏'],
    ],
    botCheck: [
      ['LAUMU-SKÁK, {name}! 🦎😈', 'CAMOUFLAGE CHECK, {name}! 🦎😈'],
    ],
    botLose: [
      ['Grrr... þú fannst mig þó ég skipti um lit, {name}! 🦎😤', 'Grrr... you spotted me even with camouflage, {name}! 🦎😤'],
    ],
  },

  kari: {
    start: [
      ['SMAP! Krókó-Kári opnar gin — þorirðu að tefla, {name}? 🐊😎', 'SNAP! Cory Croc opens his jaws — dare to play, {name}? 🐊😎'],
      ['Úr krókódílaánni beint í sigur! 🐊🌊', 'Out of Croc River straight to victory! 🐊🌊'],
    ],
    idle: [
      ['*smellir kjálkunum* SMAP! Passaðu fingurna, {name}! 🐊😏', '*snaps jaws* SNAP! Watch your fingers, {name}! 🐊😏'],
      ['Enginn kemst þurr yfir ána mína! 🐊🌊', 'Nobody crosses my river dry! 🐊🌊'],
      ['Þetta er létt eins og að synda með straumnum! 🐊😎', 'Easy as floating downstream! 🐊😎'],
      ['Bara tvö augu upp úr vatninu... ég sé allt! 🐊👀', 'Just two eyes above the water... I see everything! 🐊👀'],
    ],
    lostPiece: [
      ['Pff! Krókódílahúðin mín finnur ekki einu sinni fyrir því! 🐊', 'Pfft! My croc scales did not even feel that! 🐊'],
    ],
    lostQueen: [
      ['HVAÐ?! Drottningin mín?! Krókódílatár, {name}... nei, alvöru tár!! 🐊👑😳', 'WHAT?! My Queen?! Crocodile tears, {name}... no, real tears!! 🐊👑😳'],
    ],
    lostRook: [
      ['Hrókurinn minn! Ókei, {name}, nú hætti ég að leika mér! 🐊🏰😠', 'My Rook! Okay, {name}, now I stop playing around! 🐊🏰😠'],
    ],
    gotPiece: [
      ['SMAP!! Gleypa einn í einum bita! 🐊😎', 'CHOMP!! Swallowed in one bite! 🐊😎'],
    ],
    botCheck: [
      ['KRÓKÓDÍLA-SKÁK, {name}! SMAP! 🐊', 'CROC CHECK, {name}! SNAP! 🐊'],
    ],
    botLose: [
      ['Hvað?! Þú sigraðir krókódílinn, {name}?! Virðing — og endurleikur! 🐊👏', 'What?! You beat the crocodile, {name}?! Respect — and rematch! 🐊👏'],
    ],
  },

  dagur: {
    start: [
      ['*púar smá eldi* Hæ, {name}... Dreki Dagur hér! Eigum við góða skák? 🐲🔥', '*puffs a tiny flame* Hi, {name}... Drake Dragon here! Shall we have a good game? 🐲🔥'],
      ['Ég er kannski stór dreki, en ég er kurteis við góða skákmenn! 🐲', 'I may be a big dragon, but I am polite to good chess players! 🐲'],
    ],
    idle: [
      ['*blakar stóru vængjunum* Hmm... þú hugsar djúpt, {name}! 🐲', '*flaps big wings* Hmm... you think deeply, {name}! 🐲'],
      ['Bara smá reykur — ég brenni ekki skákborðið! 🐲💨', 'Just a little smoke — I will not burn the chessboard! 🐲💨'],
      ['Þetta er alvöru drekaskák! 🐲✨', 'This is real dragon chess! 🐲✨'],
      ['Ég þarf að vanda mig á móti þér, {name}... 🐲', 'I really need to be careful against you, {name}... 🐲'],
    ],
    lostPiece: [
      ['Úff... þú fannst glufu í drekabrynju minni, {name}! 🐲🥺', 'Oof... you found a gap in my dragon armour, {name}! 🐲🥺'],
    ],
    lostQueen: [
      ['Ó NEI!! Drekadrottningin mín fór, {name}!! *lítill reykhringur* 🐲👑😭', 'OH NO!! My Dragon Queen is gone, {name}!! *sad smoke ring* 🐲👑😭'],
    ],
    lostRook: [
      ['Æi, hrókurinn minn! Hellirinn minn skalf! 🐲🏰🥺', 'Oh no, my Rook! My cave shook! 🐲🏰🥺'],
    ],
    gotPiece: [
      ['*púff* Ég náði kalli! Sorrí, {name}! 🐲😳', '*puff* I caught a piece! Sorry, {name}! 🐲😳'],
    ],
    botCheck: [
      ['Drekaskák, {name}... passaðu kónginn! 🐲🔥', 'Dragon check, {name}... watch your King! 🐲🔥'],
    ],
    botLose: [
      ['Vá, {name}! Þú vannst næstum erfiðasta drekann! Þú ert algjör meistari! 🐲🎉🥰', 'Wow, {name}! You beat one of the toughest dragons! You are a true champion! 🐲🎉🥰'],
    ],
  },

  snorri: {
    start: [
      ['Ssssss... velkomin á toppinn, {name}!! Snákurinn Snorri er erfiðasti andstæðingurinn!! 🐍👑', 'Ssssss... welcome to the summit, {name}!! Sid Snake is the toughest of all!! 🐍👑'],
      ['Ssssss! Sýndu mér alla þína bestu skák, {name}!! 🐍⚔️', 'Ssssss! Bring your very best chess, {name}!! 🐍⚔️'],
    ],
    idle: [
      ['Ssssss... ég hringa mig utan um stöðuna þína, {name}! 🐍', 'Ssssss... I coil around your position, {name}! 🐍'],
      ['Hver einasti leikur hér er meistaraverk! Sssss! 🐍🎭', 'Every single move here is a masterpiece! Sssss! 🐍🎭'],
      ['Tungan skynjar hættu — og tækifæri! Sssss! 🐍', 'My tongue senses danger — and opportunity! Sssss! 🐍'],
      ['Þetta verður skráð í skáksöguna, {name}! Sssss! 🐍✨', 'This will be written in chess history, {name}! Sssss! 🐍✨'],
    ],
    lostPiece: [
      ['SSSSS!! Þú slóst til snáksins, {name}!! 🐍😱', 'SSSSS!! You struck the snake, {name}!! 🐍😱'],
    ],
    lostQueen: [
      ['SSSSS-NEEEEI!!! DROTTNINGIN MÍN!! Hvílíkt meistaratak hjá þér, {name}!! 🐍👑😭', 'SSSSS-NOOOO!!! MY QUEEN!! What a masterstroke, {name}!! 🐍👑😭'],
    ],
    lostRook: [
      ['SSSSS!! Hrókurinn minn féll!! Þú ert sannur meistari, {name}!! 🐍🏰😡', 'SSSSS!! My Rook fell!! You are a true master, {name}!! 🐍🏰😡'],
    ],
    gotPiece: [
      ['SSSSS-BIT! Snákurinn læsti tönnunum í kallinn! 🐍😈', 'SSSSS-BITE! The snake sank its fangs into a piece! 🐍😈'],
    ],
    botCheck: [
      ['SSSSS-SKÁK, {name}!! Engin undankoma!! 🐍🔥', 'SSSSS-CHECK, {name}!! No escape!! 🐍🔥'],
    ],
    botWin: [
      ['Ssssss... MÁT! Efsti tindurinn er enn minn, {name} — komdu aftur og reyndu! 🐍👑', 'Ssssss... CHECKMATE! The top peak is still mine, {name} — come back and try again! 🐍👑'],
    ],
    botLose: [
      ['SSSSS... ÓTRÚLEGT!! Þú sigraðir sjálfan Snorra snák, {name}!! Þú ert STÓRMEISTARI!! 🐍🏆🎉', 'SSSSS... UNBELIEVABLE!! You defeated Sid Snake himself, {name}!! You are a GRANDMASTER!! 🐍🏆🎉'],
    ],
  },
};
