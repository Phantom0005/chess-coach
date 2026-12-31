// name | moves | the idea
const F=(name,root,lines)=>({name,root,lines:lines.trim().split('\n').map(l=>{const [name,moves,idea]=l.split('|');return{name,moves:moves.split(' '),idea}})});
export const FAMILIES=[
F("Queen's Gambit",'d4 d5 c4',`
Declined|d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3|Black keeps a solid pawn on d5. The cost is that the c8 bishop is shut in for a while.
Accepted|d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O|Black takes the pawn but does not try to keep it, and uses the time to hit the centre with c5.
Slav Defence|d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4|Black supports d5 with the c-pawn, so the light bishop can still get out.
Semi-Slav|d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5|A mix of the Slav and the Declined: very solid first, then Black expands on the queenside.
Exchange Variation|d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3|White fixes the pawn structure and later pushes the b-pawn to make a weakness on c6.
Albin Countergambit|d4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Be6|Black gives a pawn to plant a strong pawn on d4 and play actively.`),
F('Italian Game','e4 e5 Nf3 Nc6 Bc4',`
Giuoco Piano|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O|A slow build-up. White prepares d4 while both sides develop safely.
Two Knights|e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6|Black counterattacks e4 and White answers quietly.
Fried Liver Attack|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3|White sacrifices a knight to drag the black king into the open. Black should usually avoid it with 5...Na5.
Two Knights, main defence|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6|The safe answer to Ng5. Black gives a pawn and gets quick development.
Evans Gambit|e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O|White gives the b-pawn to gain time and build a big centre.`),
F('Ruy Lopez','e4 e5 Nf3 Nc6 Bb5',`
Closed (Morphy)|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O|The classical main line: long-term pressure on e5 and the centre.
Berlin Defence|e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8|A very solid defence that often goes straight to an endgame.
Exchange Variation|e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4|White damages Black's pawns in return for giving up the bishop pair.`),
F('Scotch Game','e4 e5 Nf3 Nc6 d4',`
Classical|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7|White opens the centre early; Black hits the knight on d4.
Schmidt Variation|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5|Black attacks e4 and the game becomes sharp.`),
F("King's Gambit",'e4 e5 f4',`
Accepted|e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5|White gives the f-pawn for the centre and an attack. Black tries to hold the pawn.
Declined|e4 e5 f4 Bc5 Nf3 d6 Nc3 Nf6|Black ignores the pawn and uses the weakened diagonal to the white king.`),
F('Vienna Game','e4 e5 Nc3',`
Vienna Gambit|e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7|White strikes with f4; the right reply is d5 in the centre.
With Bc4|e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nd6 Bb3 Nc6 Nb5|A tricky line full of traps around f7.`),
F('Petrov Defence','e4 e5 Nf3 Nf6',`
Classical|e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6|Black counterattacks e4 instead of defending e5. Play d6 before taking on e4.`),
F('Sicilian Defence','e4 c5',`
Najdorf|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6|The most popular fighting line. a6 stops pieces landing on b5 and prepares queenside play.
Dragon|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O|Black's bishop on g7 rakes the long diagonal. Both sides often attack.
Sveshnikov|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6|Black grabs space and accepts a weak square on d5 for active pieces.
Alapin|e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3|White prepares d4 with c3 to build a full centre.
Closed|e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6|A slow setup that usually leads to a kingside attack.`),
F('French Defence','e4 e6',`
Advance|e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6|White takes space; Black attacks the base of the pawn chain at d4.
Winawer|e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7|Black pins the knight and gives White doubled pawns.
Exchange|e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6|A symmetrical, calm position.`),
F('Caro-Kann Defence','e4 c6',`
Advance|e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5|Black gets the bishop out before playing e6, then hits d4.
Classical|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6|A very solid line with easy development for Black.
Exchange|e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6|White trades in the centre and develops naturally.`),
F('Scandinavian Defence','e4 d5',`
Main Line|e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6|Black gets the queen out early and puts it somewhere safe on a5.
Modern|e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6|Black takes the pawn back with a knight instead of the queen.`),
F('Pirc Defence','e4 d6',`
Austrian Attack|e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O|White builds a big centre and Black attacks it later.`),
F('London System','d4 d5 Bf4',`
Main setup|d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3|White builds the same sturdy triangle of pawns against most replies.
Against Qb6|d4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3 c4 Qc2 Bf5|Black hits b2, so White has to answer with care.`),
F("King's Indian Defence",'d4 Nf6 c4 g6',`
Classical|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5|Black lets White have the centre, then strikes back with e5.
Saemisch|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 e5|f3 props up e4 and prepares a kingside advance.`),
F('Nimzo-Indian Defence','d4 Nf6 c4 e6 Nc3 Bb4',`
Rubinstein|d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5|Black pins the knight to control e4; White develops solidly.
Classical|d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6|Qc2 avoids doubled pawns.`),
F('English Opening','c4',`
Reversed Sicilian|c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2|White plays a Sicilian with an extra move.
Symmetrical|c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3|Both sides copy each other and fight for d4 and d5.`)];
// explanations for single moves, looked up by the moves leading to them
export const NOTES=Object.fromEntries(`
e4|Takes the centre and opens lines for the queen and bishop.
d4|Takes the centre with a pawn the queen already protects.
c4|Fights for d5 from the side.
e4 e5|Black claims an equal share of the centre.
e4 c5|The Sicilian: fights for d4 without copying White.
e4 e6|The French: prepares d5.
e4 c6|The Caro-Kann: prepares d5 and keeps the light bishop free.
e4 d5|Challenges e4 at once.
d4 d5|Stops White from playing e4 freely.
d4 Nf6|Develops and stops e4.
e4 e5 Nf3|Develops and attacks e5.
e4 e5 Nf3 Nc6|Defends e5 while developing.
e4 e5 Nf3 Nc6 Bc4|Aims the bishop at f7, the weakest square in Black's camp.
e4 e5 Nf3 Nc6 Bb5|Pressures the knight that defends e5.
e4 e5 Nf3 Nc6 d4|Opens the centre immediately.
d4 d5 c4|The Queen's Gambit: offers the c-pawn to pull Black's d-pawn away from the centre.
d4 d5 c4 e6|Supports d5 and opens the way for the dark bishop.
d4 d5 c4 c6|Supports d5 and leaves the c8 bishop free.
d4 d5 c4 dxc4|Takes the pawn and gives up the centre for now.
d4 d5 c4 e5|Counter-attacks d4 instead of defending d5.
`.trim().split('\n').map(l=>l.split('|')));
