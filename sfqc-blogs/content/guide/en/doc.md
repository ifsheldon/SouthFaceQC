# South Face of Quantum Error Correction: An introduction to QEC for CS learners

Dec 6, 2026 · @feng

This guide is a route up to CSS codes, and the code families built from them, for learners who know linear algebra and basic quantum computing but no physics or classical coding theory. Every step starts from a problem. Each formula, term or piece of physics enters only as the answer to that problem, and every term is defined by what it computes.

## Introduction

**Two faces of one mountain.** Learning quantum error correction is like climbing a mountain with two faces. Physicists usually take the north face, and most introductions follow them up it. It is steep and scenic. It opens with the formalism, such as observables, the Pauli group, stabilizers and anticommutation, before the reader has seen the problem each piece solves. Many guides also walk through codes in the order they were found, from the repetition code and Shor's code to the surface code and bivariate bicycle codes, without a map of how the codes relate. For a CS learner, this face is full of crevasses that cannot be seen from below. Physics shorthand such as "measure $Z_0Z_1$" or "syndrome" looks like solid ground, yet each phrase hides a computation that a CS learner already knows: compute a parity into a scratch bit, then read that bit.

**The south face.** This guide climbs the south face, which physicists rarely use. It is longer and gentler. It starts from what we want, which is to protect a qubit that we cannot look at, and builds CSS codes as the answers to the problems that come up on the way. Each of the first three parts climbs to a camp. Part 1 uses circuits, because a CS learner already reads them. Part 2 switches to matrices, at the point where tracing circuits gets too slow. Part 3 turns everything into bits and classical codes. Part 4 is the summit, where all the code families fit on one map. The closest earlier route we know of is chapter 5 of Mermin's textbook for computer scientists [@mermin], which also starts from the parity circuit and uses it to define what "measuring" an operator means.

**The AI guide.** An AI assistant is like a guide standing on the summit. It has climbed both faces and knows every route, but it learned mostly from physics texts, so it often points down the north face without seeing the crevasses a CS learner will fall into. This guide was written on the way up, by a CS learner and an AI guide. Each time the guide pointed north and the learner fell in, we marked the crevasse and looked for a path around it.

**What the south face misses.** The gentler route has a price. Some views can only be seen from the north face, and this guide walks past them or sees them only from a distance. Among them are measurements more general than the projections of Step 7, the Pauli group and the full stabilizer formalism, codes that are not CSS (Step 15 points at them and moves on), and fault tolerance, which asks what happens when the checks themselves go wrong. Nothing on this route needs them, but they are worth the climb. Curious learners can always take on the north face, for example with a textbook [@nc] or with the guides of Gottesman [@gottesman] and Roffe [@roffe]. From the summit it is less dangerous: you will know what lies at the bottom of each crevasse, and the Glossary gives the physics name for every idea on this route.

Three ground rules keep us on the south face:

1. **Problem first.** Each step opens with something we want and cannot yet do. A tool, formula or term appears only as the answer.
2. **The circuit is the meaning.** A check means a circuit and the bit it outputs. Matrices enter in Part 2, at the point where we must reason about many checks and many errors without simulating each pair.
3. **Names come last.** Every term is defined by what it computes. Physics names are attached afterwards as labels, collected in the Glossary.

## Before you start

### Assumed knowledge

- Linear algebra over the complex numbers: vectors, matrices, eigenvectors, projecting a vector onto a subspace.
- Qubit states as unit vectors in ket notation: $\ket{0}$ and $\ket{1}$, two-qubit basis states $\ket{00}$ to $\ket{11}$, amplitudes and superposition.
- The gates $X$ (NOT), $Z$, $H$ (Hadamard) and CNOT, and the tensor product $\otimes$ for placing qubits or gates side by side.
- Measuring a qubit in the 0/1 basis: an outcome's probability is the squared size of its amplitudes, and afterwards the state keeps only the part that matches the outcome. This also holds when you measure one qubit out of several.
- XOR, that is, addition mod 2.

Not assumed: any physics beyond this, "observables", the stabilizer formalism, or classical coding theory.

### Conventions

- **Qubit order, as in Qiskit.** Qubits are numbered from 0, and in circuit drawings qubit 0 is the top wire. In a ket, qubit 0 is the rightmost bit: $\ket{q_{n-1}\cdots q_1 q_0}$. With three qubits, $\ket{001}$ means qubit 0 is 1 and qubits 1 and 2 are 0, so a bit flip on qubit 0 turns $\ket{000}$ into $\ket{001}$. Scratch qubits get the highest numbers, so they are written leftmost.
- **Tensor products follow the kets.** In $A\otimes B$ the right-hand factor acts on the lower-numbered qubits, so $\ket{1}\otimes\ket{0} = \ket{10}$ puts qubit 1 in $\ket{1}$ and qubit 0 in $\ket{0}$.
- **Side by side means a matrix product; an underline means a tensor product.** Matrices written next to each other are multiplied: $ABC$ means $A\cdot B\cdot C$. Letters under one underline sit on different qubits instead: $\underline{ABC}$ means $A\otimes B\otimes C$, and $\underline{AB}\,C$ means $(A\otimes B)\cdot C$. Two underlined strings multiply letter by letter, because $(A\otimes B)\cdot(C\otimes D) = (A\cdot C)\otimes(B\cdot D)$. In a product, the matrix next to the state acts first: in $AB\psi$, $B$ acts on $\psi$ and then $A$ acts. Circuits are drawn in time order, so the circuit for $AB$ shows $B$ to the left of $A$.
- **Flip patterns written as strings follow the kets too.** In $\underline{IIX}$ the rightmost letter acts on qubit 0, as in Qiskit's `Pauli("IIX")`. A subscript names the qubit instead: $X_0$ is the full-size matrix with $X$ on qubit 0 and $I$ on every other qubit, so on three qubits $X_0 = \underline{IIX}$. A product of these is an ordinary matrix product, for example $Z_0Z_1 = \underline{IIZ}\,\underline{IZI} = \underline{IZZ}$.
- **Vectors and tuples go the other way.** Bit vectors, matrix columns and syndromes list their entries in index order, index 0 first, like a Python list or Qiskit's `Pauli.x` array. So $\underline{IIX}$ has the bit-flip vector $e_x = (1, 0, 0)$, and the syndrome of checks $c_0$ and $c_1$ is written $(c_0, c_1)$.
- **State vectors.** Amplitudes are listed in the order $\ket{00}, \ket{01}, \ket{10}, \ket{11}$, counting in binary, as Qiskit's `Statevector` does.
- **Bits.** Arithmetic on bits is mod 2, so $1 + 1 = 0$ and addition is XOR. A classical code with $n$ bits, $k$ data bits and distance $d$ is written $[n, k, d]$, and a quantum code uses double brackets, $[[n, k, d]]$.
- **In this guide.** Red marks bit values (bit flips, bit-parity checks, $H_Z$) and blue marks signs (sign flips, phase-parity checks, $H_X$). A term set like <dfn>this</dfn> is being defined. Side notes give optional background.

### The map of steps

| Step | The problem | What you get |
| --- | --- | --- |
| 1 | Store a qubit reliably on noisy hardware | Three obstacles: we cannot look, errors include sign flips, errors are continuous |
| 2 | What can an error do to qubits? | Every error is a combination of bit flips and sign flips |
| 3 | Learn a parity without reading the bits | The scratch-qubit parity circuit |
| 4 | Find and undo a bit flip | The repetition code and its syndrome table |
| 5 | Real errors are continuous | Reading the syndrome turns them into clean flips |
| 6 | Sign flips are invisible to bit parities | Phase-parity checks, by a change of basis |
| 7 | Simulating every check against every error does not scale | A check written as a matrix: the gate $C = P_+ - P_-$ that the circuit runs |
| 8 | Write "definite answer" as an equation | Definite answer = eigenvector |
| 9 | When does a check notice an error? | When swapping the check and the error leaves a minus sign |
| 10 | Which checks can all be definite on one state? | Checks must commute: they overlap evenly |
| 11 | Do all of this by counting | Bit vectors, check matrices, $s = He \bmod 2$ |
| 12 | Catch both kinds of flip using classical codes | CSS codes: $H_X$ and $H_Z$ with $H_X H_Z^{\T} = 0$ |
| 13 | Where do good $H_X$ and $H_Z$ come from? | Three recipes: self-orthogonal codes, geometry, products |
| 14 | What are logical operators and boundaries? | Undetected flip chains, and places where chains end unseen |
| 15 | How do stabilizer, CSS, surface and BB codes relate? | One map of the families |

## Part 1: Protecting data you cannot look at

### Step 1: The goal and the three obstacles

**Goal.** Keep one qubit's state $a\ket{0} + b\ket{1}$ intact on hardware where every qubit is occasionally disturbed. The amplitudes $a$ and $b$ are the data. We do not know them, and we must not learn them, because learning them would change the state.

**The classical baseline.** Store a bit three times, as 000 or 111, and after errors take a majority vote. One flipped bit is outvoted. This is the 3-bit repetition code.

**Spreading, not copying.** Copying an unknown qubit three times is impossible (the no-cloning theorem), but the repetition code does not need copies. Two CNOTs from qubit 0 onto two fresh qubits, qubits 1 and 2 in $\ket{0}$, turn $\ket{00}(a\ket{0} + b\ket{1})$ into $a\ket{000} + b\ket{111}$. That spreads the data over three qubits. A copy would be $(a\ket{0} + b\ket{1})\otimes(a\ket{0} + b\ket{1})\otimes(a\ket{0} + b\ket{1})$, which is a different state.

**Three obstacles remain.** The rest of Part 1 removes them one at a time.

1. **We cannot look.** A majority vote reads the bits. Reading $a\ket{000} + b\ket{111}$ returns 000 or 111 and destroys $a$ and $b$. Step 3 solves this.
2. **Errors include sign flips.** A qubit can be damaged without any bit changing: $a\ket{0} + b\ket{1}$ can become $a\ket{0} - b\ket{1}$. Classical codes never faced this. Steps 2 and 6 solve it.
3. **Errors are continuous.** A qubit can be rotated by any small amount, not only flipped. Step 5 solves this.

### Step 2: Errors are bit flips and sign flips

**Problem.** Before we can fix errors, we need a short list of what an error can do.

**Two basic kinds of damage on one qubit**

- **Bit flip**: $\ket{0}$ and $\ket{1}$ swap. This is the $X$ gate, the quantum NOT, $X = \smat{0 & 1 \\ 1 & 0}$: $a\ket{0} + b\ket{1}$ becomes $a\ket{1} + b\ket{0}$.
- **Sign flip**: $\ket{0}$ stays and $\ket{1}$ becomes $-\ket{1}$. This is the $Z$ gate, $Z = \smat{1 & 0 \\ 0 & -1}$: $a\ket{0} + b\ket{1}$ becomes $a\ket{0} - b\ket{1}$.

A sign flip changes no bit value, yet it is real damage. It turns $\ket{+} = (\ket{0} + \ket{1})/\sqrt{2}$ into $\ket{-} = (\ket{0} - \ket{1})/\sqrt{2}$, and a later Hadamard turns those two states into $\ket{0}$ and $\ket{1}$. So a sign flip now becomes a bit flip later in the computation.

Doing both gives $XZ$, which maps $\ket{0}$ to $\ket{1}$ and $\ket{1}$ to $-\ket{0}$. Physicists write $Y = iXZ$. The extra factor $i$ multiplies the whole state, and a factor on the whole state changes no measurement probability, so "both flips" and $Y$ are the same damage.

**Flip patterns.** A <dfn>flip pattern</dfn> says, for each qubit, whether it gets nothing, a bit flip, a sign flip or both. We write it as a string with one letter per qubit, $I$ for nothing and $X$, $Z$ or $Y$ for the flips, with qubit 0 on the right as in the kets. The string is underlined because its letters sit on different qubits: it is the tensor product of its letters (see Conventions). So $\underline{IIX}$ is a bit flip on qubit 0, also written $X_0$, and $\underline{ZZI}$ is sign flips on qubits 1 and 2, also written $Z_1Z_2$. Physicists call this a <dfn>Pauli string</dfn>, after the Pauli matrices $X, Y, Z$, and an error that is exactly one flip pattern a <dfn>Pauli error</dfn>.

**Every error is a combination of flips.** This is a linear-algebra fact. The four matrices $I, X, Y, Z$ form a basis of all $2\times 2$ complex matrices, so any such matrix is a weighted sum of them:

$$\begin{aligned} \begin{pmatrix} p & q \\ r & s \end{pmatrix} = {} & \tfrac12(p+s)\,I + \tfrac12(p-s)\,Z \\ & + \tfrac12(q+r)\,X + \tfrac12 i(q-r)\,Y. \end{aligned}$$

The same holds for $n$ qubits: the $4^n$ flip patterns, each read as a $2^n\times 2^n$ matrix (the tensor product of its letters), form a basis of all $2^n\times 2^n$ matrices. So any error $E$ on $n$ qubits is a weighted sum of flip patterns. Let $P$ run over the flip patterns ($\underline{III}$, $\underline{IIX}$, $\underline{ZZI}$ and so on), and let the complex number $c_P$ be the weight of pattern $P$ in $E$. Then

$$E = \sum_{P} c_P\,P.$$

For a typical error most weights are 0. For example, a small rotation of qubit 0 in a three-qubit register is $E = \cos\theta\,\underline{III} + i\sin\theta\,\underline{IIX}$: two patterns, with weights $c_{\underline{III}} = \cos\theta$ and $c_{\underline{IIX}} = i\sin\theta$, and every other weight 0. Step 5 follows this error through the checks.

**What this buys us.** If a code can find and undo every flip pattern in some set, it can also undo any error that is a weighted sum of those patterns. Step 5 shows why. From here on we design codes against flip patterns only. Realistic noise can also be random, a mixture of several possible errors, but each possibility is still a sum of flip patterns, so the same argument applies.

### Step 3: Asking a parity question without looking at the data

**Problem.** A majority vote compares bits: do qubits 0 and 1 agree? That is the parity $b_0 \xor b_1$, where 0 means they agree. We want this parity and nothing else, because learning $b_0$ or $b_1$ would destroy the superposition.

**Constraint.** The only measurement the hardware offers is reading one qubit as 0 or 1, and that reveals the qubit completely. So the data qubits must never be read.

**Solution: compute the parity into a fresh qubit, and read only that qubit.** This is ordinary reversible computation, the same move as the oracle in Deutsch–Jozsa or Grover: $\ket{0}\ket{x}$ becomes $\ket{f(x)}\ket{x}$, with the scratch qubit on the left because it has the highest number. Here $f(x) = x_0 \xor x_1$, and a CNOT XORs its control bit into its target, so two CNOTs compute it.

1. Add a scratch qubit, qubit 2, in $\ket{0}$.
2. CNOT from data qubit 0 to the scratch qubit.
3. CNOT from data qubit 1 to the scratch qubit.
4. Read only the scratch qubit.

**Trace it.** Let the data be $\psi = \alpha_{00}\ket{00} + \alpha_{01}\ket{01} + \alpha_{10}\ket{10} + \alpha_{11}\ket{11}$, where the label of each amplitude is its ket, qubit 1 then qubit 0. The scratch qubit is written first.

- After the CNOTs: $\alpha_{00}\ket{0}\ket{00} + \alpha_{01}\ket{1}\ket{01} + \alpha_{10}\ket{1}\ket{10} + \alpha_{11}\ket{0}\ket{11}$.
- Grouped by the scratch value: $\ket{0}(\alpha_{00}\ket{00} + \alpha_{11}\ket{11}) + \ket{1}(\alpha_{01}\ket{01} + \alpha_{10}\ket{10})$.
- Reading the scratch gives 0 with probability $\abs{\alpha_{00}}^2 + \abs{\alpha_{11}}^2$ and leaves the data in $\alpha_{00}\ket{00} + \alpha_{11}\ket{11}$, rescaled to length 1. It gives 1 with probability $\abs{\alpha_{01}}^2 + \abs{\alpha_{10}}^2$ and leaves $\alpha_{01}\ket{01} + \alpha_{10}\ket{10}$.

**Why the data survives.** Every branch is tagged with its own parity. Reading the tag removes the branches whose tag disagrees with the result and keeps the others, with their amplitudes in the same proportions. $\ket{00}$ and $\ket{11}$ carry the same tag, so a superposition of the two is never split. For $a\ket{00} + b\ket{11}$ the scratch reads 0 every time, and $a$ and $b$ are untouched.

**Definite answers.** When every branch of the data has the same parity, the scratch reading is the same every time. We call this a <dfn>definite answer</dfn>. In that case the state after the CNOTs is separable, $(\text{scratch state})\otimes(\text{data state})$, so reading the scratch changes nothing in the data. When the branches disagree, the state after the CNOTs is entangled, and reading the scratch does change the data: it keeps only the branches that match the result.

**Why definite answers matter for a code.** A code runs its checks again and again, and most of the time nothing has gone wrong. So on undamaged data every check must give a definite answer, for two reasons. First, otherwise reading the check would itself damage the data. On $a\ket{00} + b\ket{11}$, the question "is qubit 0 a 0 or a 1?" answers 0 with probability $\abs{a}^2$, and reading it collapses the state to $\ket{00}$ or $\ket{11}$, which destroys $a$ and $b$. The parity question answers 0 every time on this state, so asking it learns nothing about $a$ and $b$ and changes nothing. Second, only a definite answer makes a reading meaningful: if a check could read 1 with nothing wrong, a 1 would not signal an error. Readings can still be random after an error, as Step 5 shows, but only about which error happened, never about $a$ and $b$.

**Names.** This question is a <dfn>check</dfn>, and since it asks about bit values it is a <dfn>bit-parity check</dfn>. The scratch qubit is called an <dfn>ancilla</dfn>, Latin for helper. The bit read from it is a <dfn>syndrome bit</dfn>, and the list of all syndrome bits is the <dfn>syndrome</dfn>, the same word classical coding uses. A check can cover any set of qubits: one CNOT from each into the same scratch qubit computes the XOR of all of them. Physicists call this circuit "measuring $Z_0Z_1$" [@roffe]; Step 7 explains the name.

### Step 4: The repetition code: syndromes and correcting bit flips

**Problem.** Find and undo a bit flip on $a\ket{000} + b\ket{111}$ without learning $a$ or $b$.

**Two checks.** Check $c_0$ is the parity of qubits 0 and 1. Check $c_1$ is the parity of qubits 1 and 2. Each uses its own scratch qubit.

**Codewords.** In $a\ket{000} + b\ket{111}$ both branches have parity 0 for both checks, so the syndrome is (0, 0) every time and checking leaves the data alone. A <dfn>codeword</dfn> is a valid encoded state. Here that is any $a\ket{000} + b\ket{111}$, or equivalently any state on which every check has the definite answer 0. Classically the codewords are 000 and 111. The quantum codewords are all superpositions of them.

**One bit flip.** A bit flip on qubit 0 turns the codeword into $a\ket{001} + b\ket{110}$. Both branches now give parities (1, 0), so the syndrome is (1, 0) every time. It is still a definite answer, so reading it still leaves $a$ and $b$ alone.

| Error | State after the error | Syndrome $(c_0, c_1)$ | Correction |
| --- | --- | --- | --- |
| None | $a\ket{000} + b\ket{111}$ | (0, 0) | Nothing |
| Bit flip on qubit 0 | $a\ket{001} + b\ket{110}$ | (1, 0) | $X$ on qubit 0 |
| Bit flip on qubit 1 | $a\ket{010} + b\ket{101}$ | (1, 1) | $X$ on qubit 1 |
| Bit flip on qubit 2 | $a\ket{100} + b\ket{011}$ | (0, 1) | $X$ on qubit 2 |

Applying $X$ again undoes a bit flip, because $XX = I$. The correction never reads $a$ or $b$. This is the majority vote, done without looking.

**Decoding has limits.** Different flip patterns, that is, different choices of which qubits get flipped (Step 2), can share a syndrome. Bit flips on qubits 1 and 2 together, the pattern $\underline{XXI}$, turn $\ket{000}$ into $\ket{110}$, which also gives (1, 0). The <dfn>decoder</dfn> has to choose which pattern to undo. The sensible rule is the fewest flips, since rare errors seldom arrive in pairs. If the true error was the double flip, undoing qubit 0 leaves $a\ket{111} + b\ket{000}$, and the data is wrong.

**Logical operators and distance.** Flipping all three bits turns $a\ket{000} + b\ket{111}$ into $a\ket{111} + b\ket{000}$. Every check still reads 0, so nothing notices, yet the data has changed: this is a bit flip of the encoded qubit itself. A flip pattern that no check notices but that changes the data is a <dfn>logical operator</dfn>. The fewest flips in any logical operator is the code's <dfn>distance</dfn>, here 3, so any single bit flip can be corrected. A code that uses $n$ qubits to store $k$ qubits with distance $d$ is written $[[n, k, d]]$, with double brackets for a quantum code. Against bit flips this code acts as $[[3, 1, 3]]$. Step 6 shows its weakness.

### Step 5: Continuous errors become clean flips

**Problem.** Real disturbances are not clean flips. A qubit can be rotated by a small, arbitrary amount.

**Example.** Qubit 0 of the codeword suffers $E = \cos\theta\,I + i\sin\theta\,X_0$, a small rotation when $\theta$ is small. By Step 2, this is a weighted sum of two flip patterns: "nothing" and "bit flip on qubit 0".

- After the error: $\cos\theta\,(a\ket{000} + b\ket{111}) + i\sin\theta\,(a\ket{001} + b\ket{110})$.
- After both check circuits: $\cos\theta\,\ket{00}(a\ket{000} + b\ket{111}) + i\sin\theta\,\ket{01}(a\ket{001} + b\ket{110})$. The scratch qubits of $c_0$ and $c_1$ are qubits 3 and 4, so they are written first, with $c_1$ leftmost. So the ket $\ket{01}$ here is the syndrome $(c_0, c_1) = (1, 0)$: kets put qubit 0 on the right, and tuples put index 0 first.
- Reading the scratch qubits gives one of two outcomes $(c_0, c_1)$:
  - (0, 0), with probability $\cos^2\theta$. The data is now exactly $a\ket{000} + b\ket{111}$: no error at all.
  - (1, 0), with probability $\sin^2\theta$. The data is now exactly $a\ket{001} + b\ket{110}$. The factor $i$ multiplies the whole state, so it changes nothing. This is a clean bit flip on qubit 0, which Step 4's table undoes.

The error could have had any of infinitely many values of $\theta$. Reading the syndrome forced it to become either "nothing" or "exactly one bit flip". This is called the <dfn>discretization of errors</dfn>.

**Random, but only about the error.** The two outcomes have probabilities $\cos^2\theta$ and $\sin^2\theta$, which depend on the error alone and not on $a$ or $b$. So the reading learns which flip pattern happened and nothing about the data. Within each outcome the syndrome is definite again, as in Step 4's table, so reading it leaves $a$ and $b$ alone. This is Step 3's rule at work: a reading whose probabilities depended on $a$ and $b$ would be measuring the data, and would destroy it.

**The general rule.** Write any error as a weighted sum of flip patterns, $E = \sum_P c_P\,P$, as in Step 2. Each pattern sends the codeword to a state carrying that pattern's syndrome. Reading the syndrome keeps only the patterns that share the observed syndrome. If the correction for that syndrome undoes those patterns, the codeword is restored exactly. Strictly, the state collapses onto one syndrome, not onto one pattern: patterns that share a syndrome stay mixed, and choosing among them is the decoding problem from Step 4.

So a code that corrects a set of flip patterns also corrects every weighted sum of them, including continuous rotations. Obstacle 3 is gone, and from here on we only reason about flip patterns.

### Step 6: Catching sign flips with phase-parity checks

**Problem.** A sign flip on any one qubit of $a\ket{000} + b\ket{111}$ gives $a\ket{000} - b\ket{111}$. No bit changed, so every bit-parity check still reads 0, and the error is invisible. Yet the encoded qubit went from $a\ket{0} + b\ket{1}$ to $a\ket{0} - b\ket{1}$. In this code a single sign flip is a logical operator, so against sign flips its distance is only 1.

**Idea: change basis so that sign flips look like bit flips.** The Hadamard gate swaps the two bases: $H\ket{0} = \ket{+}$ and $H\ket{1} = \ket{-}$, and applying $H$ again swaps them back. In the $\pm$ basis the two flips trade roles:

- a sign flip acts like NOT: $Z\ket{+} = \ket{-}$ and $Z\ket{-} = \ket{+}$;
- a bit flip only changes a sign: $X\ket{+} = \ket{+}$ and $X\ket{-} = -\ket{-}$.

In matrix form, $HXH = Z$ and $HZH = X$.

**The phase-parity check.** To ask "do qubits 0 and 1 have the same $\pm$ value?", apply $H$ to qubits 0 and 1, run the parity circuit of Step 3, then apply $H$ to qubits 0 and 1 again. Reading $\ket{+}$ as 0 and $\ket{-}$ as 1, it returns the parity of those $\pm$ values. It catches a sign flip on either qubit, because that flips a $\pm$ value, and it ignores bit flips, because those only change a sign.

**Why this check is named $X$.** Physicists call this check "measuring $X_0X_1$", or an <dfn>$X$-type check</dfn>, and call the bit-parity check a <dfn>$Z$-type check</dfn>. The letter names a gate, and the check asks what that gate would do to the state: leave it unchanged, or flip its sign. For one qubit, $X\ket{+} = \ket{+}$ and $X\ket{-} = -\ket{-}$, so "is the qubit $+$ or $-$?" is the same question as "does $X$ leave the qubit unchanged, or flip its sign?" For two qubits, $X$ on both leaves $\ket{{+}{+}}$ and $\ket{{-}{-}}$ unchanged and flips the sign of $\ket{{+}{-}}$ and $\ket{{-}{+}}$, so "do qubits 0 and 1 have the same $\pm$ value?" is the question about $X_0X_1$. In the same way $Z\ket{0} = \ket{0}$ and $Z\ket{1} = -\ket{1}$, so the 0/1 question is about $Z$, and Step 3's bit-parity check is about $Z_0Z_1$. The circuit never applies $X_0X_1$ to the data. The letter only names the question, and Step 7 derives it from the question. Why "unchanged or sign flipped" is the right thing to ask about comes in Part 2: the scratch bit reads the same value every time exactly when the check's gate leaves the state unchanged or flips its sign (Steps 7 and 8), and an error is detected exactly when it swaps those two cases (Step 9).

**Why the letters cross.** A $Z$-type check catches bit flips ($X$ errors), and an $X$-type check catches sign flips ($Z$ errors). An error is caught when it changes the check's answer. $X$ swaps $\ket{0}$ and $\ket{1}$, so it changes the answer to the $Z$ question, but it only multiplies $\ket{-}$ by $-1$, so it leaves the answer to the $X$ question alone. $Z$ does the opposite. So each kind of check is blind to errors of its own letter and catches errors of the other letter.

**One kind of check is not enough.** The mirror-image code $a\ket{{+}{+}{+}} + b\ket{{-}{-}{-}}$ with phase-parity checks on qubits (0, 1) and (1, 2) corrects one sign flip, but a single bit flip is now invisible and harmful. A useful code needs both kinds of check on the same qubits. Shor's 9-qubit code [@shor95] did this by nesting the two repetition codes. CSS codes, in Part 3, do it in general.

**Two questions that circuits answer slowly.** Part 2 replaces circuit tracing with calculation and answers both.

**Question 1: can both kinds of check be definite on the same state?** A useful code needs both kinds of check on the same qubits, and a codeword must give every check a definite answer, the same reading every time (Step 3). So some state has to be definite for a bit-parity check and a phase-parity check at once. Whether such a state exists depends on how many qubits the two checks share.

**Sharing one qubit: no such state.** Ask "is qubit 0 a 0 or a 1?" and "is qubit 0 $+$ or $-$?". The state $\ket{0}$ always answers 0 to the first. But $\ket{0} = (\ket{+} + \ket{-})/\sqrt{2}$ is half $+$ and half $-$, so its answer to the second is random. The other way round, $\ket{+}$ and $\ket{-}$ are definite on the second question and random on the first. No state is definite on both.

**Sharing two qubits: such a state exists.** Ask "do qubits 0 and 1 have the same bit value?" and "do they have the same $\pm$ value?". In $(\ket{00} + \ket{11})/\sqrt{2}$ both branches have equal bits, so the first answer is always "same". Written in the $\pm$ basis, the same state is $(\ket{{+}{+}} + \ket{{-}{-}})/\sqrt{2}$, because the mixed terms cancel:

$$\begin{aligned} \ket{{+}{+}} + \ket{{-}{-}} &= \tfrac12(\ket{00} + \ket{01} + \ket{10} + \ket{11}) \\ &\quad + \tfrac12(\ket{00} - \ket{01} - \ket{10} + \ket{11}) \\ &= \ket{00} + \ket{11}. \end{aligned}$$

Both branches have equal $\pm$ values, so the second answer is always "same" too.

So one shared qubit rules the pair out, and two shared qubits allow it. Step 10 shows the general rule: a bit-parity check and a phase-parity check can both be definite exactly when they share an even number of qubits. Step 12 writes this rule as $H_X H_Z^{\T} = 0$, the one condition that defines CSS codes.

**Question 2: which errors does each check catch?** With many qubits, many checks and many flip patterns, tracing a circuit for every pair is impractical.

## Part 2: From circuits to algebra

### Step 7: A question written as a matrix

**Problem.** Answer Step 6's two questions by calculation instead of by tracing circuits. Start with the second, which errors a check catches. A check catches an error $E$ when $E$ moves the data from the states that read 0 into the states that read 1. Errors are already matrices (Step 2). If a check is a matrix too, this test becomes a calculation. This step finds that matrix in four moves: describe what reading the scratch qubit does to the data, notice that this description cannot be run as a gate, find the gate that the circuit runs instead, and write that gate as a matrix.

**What a check does, abstractly.** A two-answer question splits the states into two perpendicular subspaces: the states that always give one answer, and the states that always give the other. For the bit parity of qubits 0 and 1, these are $V_{\text{even}} = \Span\{\ket{00}, \ket{11}\}$ and $V_{\text{odd}} = \Span\{\ket{01}, \ket{10}\}$. Every state has a part in each:

$$\begin{aligned} \psi &= \psi_{\text{even}} + \psi_{\text{odd}}, \\ \psi_{\text{even}} &= \alpha_{00}\ket{00} + \alpha_{11}\ket{11}, \\ \psi_{\text{odd}} &= \alpha_{01}\ket{01} + \alpha_{10}\ket{10}. \end{aligned}$$

Step 3 traced what reading the scratch qubit does. It gives 0 with probability $\norm{\psi_{\text{even}}}^2$ and leaves the data in $\psi_{\text{even}}$, rescaled to length 1, or it gives 1 with probability $\norm{\psi_{\text{odd}}}^2$ and leaves $\psi_{\text{odd}}$, rescaled.

**Reading the scratch is a projection.** The matrix that turns $\psi$ into $\psi_{\text{even}}$ is called the <dfn>projector</dfn> onto $V_{\text{even}}$, written $P_{\text{even}}$. It is built from the states that span $V_{\text{even}}$. For a unit vector $v$, write $\bra{v}$ for its conjugate transpose, a row vector. Then $\braket{v|\psi}$, a row times a column, is a number, and $\ketbra{v}{v}$, a column times a row, is a matrix. It sends $\psi$ to $\braket{v|\psi}\,\ket{v}$, the part of $\psi$ along $v$. Adding one such matrix for each state that spans $V_{\text{even}}$ gives

$$\begin{aligned} P_{\text{even}} &= \ketbra{00}{00} + \ketbra{11}{11} \\ &= \begin{pmatrix} 1 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \end{pmatrix} + \begin{pmatrix} 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 1 \end{pmatrix} \\ &= \begin{pmatrix} 1 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 1 \end{pmatrix}. \end{aligned}$$

Multiplying it out confirms that it keeps the even entries of $\psi = (\alpha_{00}, \alpha_{01}, \alpha_{10}, \alpha_{11})$ and deletes the odd ones:

$$\begin{aligned} P_{\text{even}}\,\psi &= \begin{pmatrix} 1 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 0 \\ 0 & 0 & 0 & 1 \end{pmatrix} \begin{pmatrix} \alpha_{00} \\ \alpha_{01} \\ \alpha_{10} \\ \alpha_{11} \end{pmatrix} \\ &= \begin{pmatrix} \alpha_{00} \\ 0 \\ 0 \\ \alpha_{11} \end{pmatrix} = \psi_{\text{even}}. \end{aligned}$$

This construction needs the spanning states to be perpendicular unit vectors, as $\ket{00}$ and $\ket{11}$ are. In the same way $P_{\text{odd}} = \ketbra{01}{01} + \ketbra{10}{10}$ keeps the odd part. $P_{\text{even}} + P_{\text{odd}} = I$, because the two parts add back up to $\psi$. Step 3's trace now reads: the scratch gives 0 with probability $\norm{P_{\text{even}}\psi}^2$ and leaves $P_{\text{even}}\psi$, rescaled, and it gives 1 with probability $\norm{P_{\text{odd}}\psi}^2$ and leaves $P_{\text{odd}}\psi$, rescaled. Quantum-information textbooks describe every measurement this way, under the name <dfn>projective measurement</dfn> [@nc].

**A projector cannot be run as a gate.** $P_{\text{even}}$ sends $\ket{01}$ and $\ket{10}$ to zero, so it throws part of the state away, and nothing can undo that. Gates never throw anything away: every gate can be undone. So the circuit's gates cannot apply $P_{\text{even}}$, and only the final reading of the scratch qubit throws anything away. What the gates do instead rests on one trick: detecting a sign.

**Detecting a sign.** As any introduction to quantum computing shows, a sign on the whole state is invisible: $\psi$ and $-\psi$ are the same state. A sign on one branch can be seen. $\ket{+}$ and $\ket{-}$ differ only in the sign of $\ket{1}$, and $H$ tells them apart by turning them into $\ket{0}$ and $\ket{1}$. So after an $H$, the sign becomes a bit.

**Moving a sign onto a scratch qubit.** Put the scratch qubit in $\ket{+}$ by applying $H$ to $\ket{0}$. Then apply a gate $U$ to the data only in the branch where the scratch qubit is 1. This is a <dfn>controlled-$U$</dfn> gate. If $U$ leaves the data unchanged or flips its sign, the result is

$$\begin{aligned} U\psi = \psi: &\quad \tfrac{1}{\sqrt{2}}\big(\ket{0}\psi + \ket{1}\psi\big) = \ket{+}\,\psi, \\ U\psi = -\psi: &\quad \tfrac{1}{\sqrt{2}}\big(\ket{0}\psi - \ket{1}\psi\big) = \ket{-}\,\psi. \end{aligned}$$

As in Step 3, the scratch qubit is written first. In both cases the data ends where it started, and $U$'s sign now sits on the scratch qubit, where a second $H$ turns it into the reading 0 or 1. This move is called <dfn>phase kickback</dfn> [@cleve98].

**The gate that signs one answer.** So the circuit needs a gate that leaves the states with one answer alone and multiplies the states with the other answer <mark>by $-1$</mark>. For bit parity, that gate is

$$C = P_{\text{even}} - P_{\text{odd}}, \qquad C\psi = \psi_{\text{even}} - \psi_{\text{odd}}.$$

For any two-answer question, write $P_+$ for the projector onto the states that read 0, which $C$ leaves alone, and $P_-$ for the projector onto the states that read 1, which $C$ multiplies by $-1$. Then $C = P_+ - P_-$. The subscript is the sign that $C$ gives those states. It does not refer to the state $\ket{+}$, although for the $\pm$ question below the two happen to coincide.

Now run the kickback circuit with $C$ as $U$, on a data state $\psi$ that has both parts. After the controlled-$C$ the state is $(\ket{0}\psi + \ket{1}C\psi)/\sqrt{2}$. The second $H$ then acts on the scratch qubit, and the state becomes

$$\begin{aligned} &\tfrac{1}{\sqrt2}\big(H\ket{0}\,\psi + H\ket{1}\,C\psi\big) \\ &= \tfrac12\big(\ket{0}\psi + \ket{1}\psi + \ket{0}C\psi - \ket{1}C\psi\big) \\ &\quad \text{(collect the } \ket{0} \text{ terms and the } \ket{1} \text{ terms)} \\ &= \ket{0}\,\tfrac12(\psi + C\psi) + \ket{1}\,\tfrac12(\psi - C\psi) \\ &\quad \text{(because } \psi = P_+\psi + P_-\psi \text{, } C\psi = P_+\psi - P_-\psi\text{)} \\ &= \ket{0}\,P_+\psi + \ket{1}\,P_-\psi. \end{aligned}$$

Reading the scratch qubit now gives 0 with probability $\norm{P_+\psi}^2$ and leaves $P_+\psi$, rescaled: exactly the projection above. So the two descriptions fit together. $C$ is the gate that the circuit runs to ask the question, and $P_+$ and $P_-$ describe what the answer does to the data. This circuit is called the <dfn>Hadamard test</dfn> [@kitaev95].

**Why $-1$ and not another number.** Leaving one group alone is the simplest choice. Suppose $C$ multiplied the other group by some number $\lambda$, so that $C\psi = P_+\psi + \lambda P_-\psi$. Redo the last step of the derivation above with this $C$:

$$\begin{aligned} \tfrac12(\psi + C\psi) &= \tfrac12\big(P_+\psi + P_-\psi + P_+\psi + \lambda P_-\psi\big) \\ &= P_+\psi + \tfrac{1+\lambda}{2}\,P_-\psi, \\ \tfrac12(\psi - C\psi) &= \tfrac12\big(P_+\psi + P_-\psi - P_+\psi - \lambda P_-\psi\big) \\ &= \tfrac{1-\lambda}{2}\,P_-\psi. \end{aligned}$$

Look at what this does to a state whose answer is 1, such as $\ket{01}$ for the bit-parity check. It has $P_+\psi = 0$ and $P_-\psi = \psi$, so the test leaves $\ket{0}\,\tfrac{1+\lambda}{2}\psi + \ket{1}\,\tfrac{1-\lambda}{2}\psi$. With $\lambda = -1$ this is $\ket{1}\psi$: the scratch qubit reads 1 every time, and the flip is detected. With $\lambda = 2$ it is $\tfrac32\ket{0}\psi - \tfrac12\ket{1}\psi$. Now the scratch qubit can read 0, so the check sometimes reports answer 0 for a state whose answer is 1, and the flip goes unnoticed. (The squared lengths $\tfrac94$ and $\tfrac14$ do not even add up to 1, because such a $C$ is not a gate at all; the side note explains why.) Any $\lambda \ne -1$ has the same problem. The term $\tfrac{1+\lambda}{2}P_-\psi$ rides along with reading 0, so reading 0 no longer means "answer 0", and after reading 0 the data still holds a piece of $P_-\psi$ instead of being projected. Only $1 + \lambda = 0$ removes that term, so $\lambda = -1$. Then $\tfrac{1-\lambda}{2} = 1$, and reading 1 leaves exactly $P_-\psi$.

**The matrices.** Column $j$ of a matrix is where it sends the $j$-th basis state. For bit parity, $C$ keeps the even basis states and negates the odd ones, so

$$C = P_{\text{even}} - P_{\text{odd}} = \begin{pmatrix} 1 & 0 & 0 & 0 \\ 0 & -1 & 0 & 0 \\ 0 & 0 & -1 & 0 \\ 0 & 0 & 0 & 1 \end{pmatrix}.$$

For the 0/1 question on one qubit, $P_+ = \ketbra{0}{0}$ and $P_- = \ketbra{1}{1}$, so

$$C = \begin{pmatrix} 1 & 0 \\ 0 & 0 \end{pmatrix} - \begin{pmatrix} 0 & 0 \\ 0 & 1 \end{pmatrix} = \begin{pmatrix} 1 & 0 \\ 0 & -1 \end{pmatrix} = Z.$$

For the $\pm$ question, $P_+ = \ketbra{+}{+}$ and $P_- = \ketbra{-}{-}$, with $\ket{+} = (1, 1)/\sqrt{2}$ and $\ket{-} = (1, -1)/\sqrt{2}$, so

$$C = \tfrac12 \begin{pmatrix} 1 & 1 \\ 1 & 1 \end{pmatrix} - \tfrac12 \begin{pmatrix} 1 & -1 \\ -1 & 1 \end{pmatrix} = \begin{pmatrix} 0 & 1 \\ 1 & 0 \end{pmatrix} = X.$$

**Why the bit-parity matrix is $Z\otimes Z$.** $C$ puts the sign $(-1)^{f(x)}$ on the basis state $\ket{x_1x_0}$, where $f(x) = x_0 \xor x_1$ is Step 3's parity. XOR of bits becomes a product of signs:

$$(-1)^{x_0 \,\xor\, x_1} = (-1)^{x_1}\,(-1)^{x_0}$$

Equal bits give $(+1)(+1)$ or $(-1)(-1)$, both $+1$, and different bits give $-1$. On one qubit, multiplying $\ket{x}$ by $(-1)^x$ is the gate $Z$, so $C$ is a $Z$ on each qubit. For matrices that are zero off the diagonal, the tensor product multiplies the diagonal entries pairwise, and the result is the matrix above:

$$\begin{pmatrix} 1 & 0 \\ 0 & -1 \end{pmatrix} \otimes \begin{pmatrix} 1 & 0 \\ 0 & -1 \end{pmatrix} = \begin{pmatrix} 1 & 0 & 0 & 0 \\ 0 & -1 & 0 & 0 \\ 0 & 0 & -1 & 0 \\ 0 & 0 & 0 & 1 \end{pmatrix}$$

So the bit-parity check is $Z\otimes Z$, written $Z_0Z_1$. The same argument in the $\pm$ basis gives $X\otimes X$ for the phase parity of qubits 0 and 1. This is why a check can be written one letter per qubit, just like a flip pattern.

| Question | Reads 0, kept by $C$ | Reads 1, negated by $C$ | Its matrix $C$ |
| --- | --- | --- | --- |
| Is the qubit 0 or 1? | $\ket{0}$ | $\ket{1}$ | $\smat{1 & 0 \\ 0 & -1}$, called $Z$ |
| Is the qubit $+$ or $-$? | $\ket{+}$ | $\ket{-}$ | $\smat{0 & 1 \\ 1 & 0}$, called $X$ |
| Bit parity of qubits 0, 1 | $\ket{00}, \ket{11}$ | $\ket{01}, \ket{10}$ | $\smat{1 & 0 & 0 & 0 \\ 0 & -1 & 0 & 0 \\ 0 & 0 & -1 & 0 \\ 0 & 0 & 0 & 1} = Z\otimes Z$ |
| Phase parity of qubits 0, 1 | $\ket{{+}{+}}, \ket{{-}{-}}$ | $\ket{{+}{-}}, \ket{{-}{+}}$ | $X\otimes X$ |

**This is where the letters come from.** Nobody picked "$Z$" for the 0/1 question: the gate that signs its answers is the matrix named $Z$, and for the $\pm$ question it is $X$. This matches Step 6's reading of the letter: a check asks whether its gate would leave the state unchanged or flip its sign.

**Step 3's circuit is this test.** For $C = Z\otimes Z$, the controlled-$C$ is two controlled-$Z$ gates, from the scratch qubit onto data qubit 0 and onto data qubit 1. A controlled-$Z$ only multiplies $\ket{11}$ by $-1$, so it does not matter which of its two qubits is called the control. A Hadamard on one qubit before and after a controlled-$Z$ turns it into a CNOT that targets that qubit, because $HZH = X$. Insert $HH = I$ between the two controlled-$Z$ gates, and the Hadamard test becomes a CNOT from data qubit 0 to the scratch, then a CNOT from data qubit 1 to the scratch. That is Step 3's circuit exactly [@mermin]. One circuit, two readings: "compute the parity into a scratch bit" and "move the sign of $C$ onto the scratch bit". The figure below draws both.

&#91;embedded content: parity check Z₁Z₂ · one circuit, two readings\]

On the left, Step 3's reading: two CNOTs XOR the data bits into the scratch qubit. On the right, Step 7's reading: the scratch qubit carries ψ and Z⊗Z·ψ in two branches, and the second H adds or subtracts them. Both circuits output the same bit, and only the scratch qubit is ever read.

**Back to the goal.** For any state $\varphi$, $C\varphi = \varphi_{\text{even}} - \varphi_{\text{odd}}$. So $C\varphi = \varphi$ exactly when $\varphi$ has no odd part, and $C\varphi = -\varphi$ exactly when it has no even part. A code state $\psi$ reads 0, so $C\psi = \psi$. Now let bit flips hit it. Name the flipped qubits with a bit string $e = e_1e_0$, where $e_i = 1$ means “flip qubit $i$”, and write $X^{e}$ for the gate that does those flips. Flipping the bits where $e$ has a 1 is XOR with $e$, so $X^{e}\ket{x} = \ket{x \xor e}$. Recall that $f(x) = x_0 \xor x_1$ is the parity that the check computes (Step 3): the basis state $\ket{x}$ is even when $f(x) = 0$ and odd when $f(x) = 1$. Applied to the flips, $f(e)$ is the parity of the flips: 1 when an odd number of the two checked qubits are flipped. Then

$$\begin{aligned} f(x \xor e) &= (x_0 \xor e_0) \xor (x_1 \xor e_1) \\ &\quad \text{(XORs can be reordered)} \\ &= (x_0 \xor x_1) \xor (e_0 \xor e_1) \\ &= f(x) \xor f(e). \end{aligned}$$

Now apply this to the code state. It reads 0, so it has no odd part: $\psi$ is a sum of even basis states $\ket{x}$, those with $f(x) = 0$. The flips send each of them to $\ket{x \xor e}$, whose parity is $f(x \xor e) = f(x) \xor f(e) = f(e)$. So the damaged state $X^{e}\psi$ is a sum of basis states that all have the same parity, $f(e)$.

If $e$ flips an odd number of the two checked qubits, then $f(e) = 1$. The damaged state has no even part, so $C(X^{e}\psi) = -X^{e}\psi$, and it reads 1 every time: the error is caught. If $e$ flips an even number, every basis state stays even, so $C(X^{e}\psi) = X^{e}\psi$, and it still reads 0. No circuit was traced. Step 9 extends this to every flip pattern and every check, with an argument that never looks at basis states.

**One symbol, two roles.** The error $Z_0$ is something that happens to the data. The check $Z_0Z_1$ is a question. Its matrix is never applied to the data on its own: it appears only inside the Hadamard test, controlled by the scratch qubit, so that its sign lands on the scratch qubit.

**Physics name.** Physicists call a check's matrix an <dfn>observable</dfn>, and "measure $C$" means "run the Hadamard test for $C$ and read the scratch qubit". The numbers that $C$ multiplies the two answers' states by, $+1$ and $-1$, are the answers' <dfn>labels</dfn>: reading $b$ has the label $(-1)^b$.

**The measurement you already know.** "Measure $C$" sounds like a new kind of operation, but it only stretches the measurement from Assumed knowledge. Take one qubit $a\ket{0} + b\ket{1}$ and $C = Z$. Then $P_+ = \ketbra{0}{0}$, so the test reads 0 with probability $\abs{a}^2$ and leaves $\ket{0}$, and reads 1 with probability $\abs{b}^2$ and leaves $\ket{1}$: exactly what reading the qubit in the 0/1 basis does. The circuit agrees. The same rewrite that turned the test for $Z\otimes Z$ into Step 3's circuit above turns the test for $Z$ into a single CNOT from the qubit onto the scratch. That CNOT copies the bit, so reading the scratch reads the qubit. So "measure $Z$" is the ordinary measurement [@mermin], and "measure $Z_0Z_1$" is the same operation with a coarser question: it asks only for the parity, not for each bit. Reading qubits 0 and 1 directly splits a state four ways, one per pair of bit values, and destroys $a\ket{00} + b\ket{11}$. Measuring $Z_0Z_1$ splits it only two ways, by parity, and leaves that state alone.

### Step 8: Definite answers are eigenvectors

**Problem.** Step 3 asked every check to give a definite answer on undamaged data. Write that condition as a matrix equation, so that Steps 9 and 10 can calculate with it.

**From the gate.** For any state, $C\psi = P_+\psi - P_-\psi$ while $\psi = P_+\psi + P_-\psi$. So $C\psi = \psi$ exactly when $P_-\psi = 0$: $\psi$ has no part that reads 1, and the scratch reads 0 every time. Likewise, $C\psi = -\psi$ exactly when $P_+\psi = 0$, and the scratch reads 1 every time. So "$\psi$ has the definite answer with label $c$" means exactly $C\psi = c\psi$: $\psi$ is an eigenvector of $C$, and its eigenvalue $c$ is the answer's label.

**Check it with plain vectors.** Write the two-qubit state as $\psi = (\alpha_{00}, \alpha_{01}, \alpha_{10}, \alpha_{11})$, in the order $\ket{00}, \ket{01}, \ket{10}, \ket{11}$. Then $(Z\otimes Z)\,\psi = (\alpha_{00}, -\alpha_{01}, -\alpha_{10}, \alpha_{11})$: the two odd-parity entries change sign.

- $(Z\otimes Z)\,\psi = \psi$ forces $\alpha_{01} = \alpha_{10} = 0$, so only even terms remain. That is exactly Step 3's condition for "the scratch always reads 0".
- $(Z\otimes Z)\,\psi = -\psi$ forces $\alpha_{00} = \alpha_{11} = 0$, so only odd terms remain: "the scratch always reads 1".
- Example: $(0.6, 0, 0, 0.8)$ is unchanged, so it has eigenvalue $+1$ and the scratch always reads 0. $(0.6, 0.8, 0, 0)$ becomes $(0.6, -0.8, 0, 0)$, which is neither $\psi$ nor $-\psi$, so the scratch reads 0 with probability 0.36 and 1 with probability 0.64.

| What the circuit shows | What the matrix says |
| --- | --- |
| Scratch reads 0 every time | $C\psi = +\psi$ (eigenvalue $+1$) |
| Scratch reads 1 every time | $C\psi = -\psi$ (eigenvalue $-1$) |
| Scratch reads at random | $\psi$ is not an eigenvector of $C$ |
| Probability that the scratch reads 0 | $\norm{P_+\psi}^2$, the squared length of the $+1$ part |

**When each view helps.** For one check, the circuit view of Step 3 is enough. The matrix view pays off in three situations:

- reasoning about many checks against many errors without simulating (Steps 9 and 10);
- treating both bases with one description, since $Z\otimes Z$ and $X\otimes X$ are handled identically;
- separating what a check asks from how a circuit asks it. Many circuits ask the same check, for example with the CNOTs in a different order. In CS terms the matrix is the specification, each circuit is an implementation, and the table above is the proof that the implementation meets the specification.

### Step 9: Detecting an error is a minus sign

**Problem.** Given a check $C$ and a flip pattern $E$, decide on paper whether $E$ changes $C$'s answer.

**The goal comes first.** On a codeword every check has a definite answer. We want each likely error to flip the answer of at least one check, turning a reliable 0 into a reliable 1.

**Derivation.** A codeword $\psi$ has a definite answer for check $C$; call its label $c$ (Step 7), so $C\psi = c\psi$. The error turns $\psi$ into $E\psi$. We want $C$'s answer on $E\psi$, so we need $C(E\psi)$. All we know is how $C$ acts on $\psi$, and in $C(E\psi)$ the error $E$ stands between them. So swap the order of $C$ and $E$, which can cost a sign, to bring $C$ next to $\psi$:

- If $CE = -EC$, then $C(E\psi) = -E(C\psi) = -c\,(E\psi)$. The damaged state has a definite answer with the opposite label $-c$, so the scratch bit flips from a reliable 0 to a reliable 1. <mark>The error is detected.</mark>
- If $CE = EC$, then $C(E\psi) = E(C\psi) = c\,(E\psi)$. The damaged state gives the same answer as before, so <mark>this check cannot tell whether $E$ happened.</mark>

Two flip patterns always satisfy one of the two equations (shown next), so "$E$ flips $C$'s answer" and "$CE = -EC$" say the same thing. Physicists say $C$ and $E$ <dfn>anticommute</dfn> in the first case and <dfn>commute</dfn> in the second. The word names the minus sign. Its purpose is detection.

**Where the minus sign comes from, on one qubit.** $ZX = \smat{0 & 1 \\ -1 & 0}$ and $XZ = \smat{0 & -1 \\ 1 & 0}$, so $ZX = -XZ$. Any two different flips on the same qubit ($X$ and $Z$, $X$ and $Y$, $Y$ and $Z$) anticommute, and every flip commutes with itself and with $I$. A state check agrees: for the check $Z$, $\ket{0}$ has a definite answer with label $+1$ (it reads 0), and $X\ket{0} = \ket{1}$ has label $-1$ (it reads 1).

**On many qubits.** Both patterns are tensor products, so swapping the order of $C$ and $E$ swaps their two letters on each qubit separately (Conventions). Each qubit where both letters are flips, and the flips differ, contributes one minus sign. Let $m$ count the qubits where $C$ and $E$ carry different letters, neither of them $I$. Then

$$CE = (-1)^{m}\,EC.$$

Odd $m$ means the answer flips; even $m$ means it does not.

**Back to parity.** For a bit-parity check ($Z$ on a set $S$ of qubits) and a bit-flip pattern ($X$ on a set $F$), $m$ is the size of $S \cap F$, the number of checked bits that were flipped. So the rule says "the answer flips when an odd number of the checked bits are flipped", which is what parity counting gave in Steps 3 and 4 and the XOR argument gave in Step 7. Against the check $Z_0Z_1$: the error $X_0$ has overlap 1 and is detected; $X_0X_1$ has overlap 2 and is not; the sign flip $Z_0$ carries the same letter as the check, so $m = 0$ and it is invisible, as Step 6 found.

**Why use the rule when counting already works?** Because it covers every pair of check and error at once, in either basis, and also covers mixed checks such as $\underline{IXZZX}$, which have no simple "parity of bits" story. It also turns detection into counting, which Part 3 turns into matrix arithmetic mod 2.

### Step 10: Which checks can have definite answers together

**Problem.** A code needs a set of checks that all answer 0 (eigenvalue $+1$) on every codeword. Which sets of checks allow that? This is Step 6's first question.

**Anticommuting checks can never both be definite.** Suppose $C_1\psi = c_1\psi$ and $C_2\psi = c_2\psi$, while $C_1C_2 = -C_2C_1$. Then $C_1C_2\psi = c_1c_2\psi$, but also $C_1C_2\psi = -C_2C_1\psi = -c_1c_2\psi$. So $c_1c_2\psi = -c_1c_2\psi$, and since $c_1c_2$ is $\pm 1$, $\psi = 0$. No state has definite answers to both.

**Commuting checks can.** Every check matrix is Hermitian, meaning it equals its own conjugate transpose: each $\ketbra{v}{v}$ does, so $C = P_+ - P_-$ does too (the side note in Step 7 has the details). A standard linear-algebra fact says that commuting Hermitian matrices share a basis of eigenvectors, so some states are eigenvectors of all the checks at once.

**Step 6's examples, revisited.** The check $Z$ on qubit 0 and the check $X$ on qubit 0 differ on one qubit, so $m = 1$: they anticommute, and no state is definite for both. $Z_0Z_1$ and $X_0X_1$ differ on two qubits, so $m = 2$: they commute, and $(\ket{00} + \ket{11})/\sqrt{2}$ is definite for both.

**The rule for the two kinds of check.**

- Two bit-parity checks always commute, since their letters are all $Z$.
- Two phase-parity checks always commute, since their letters are all $X$.
- A bit-parity check and a phase-parity check commute exactly when they share an even number of qubits.

**The code space and its size.** The code space is the set of states on which every check answers 0. Physicists call the checks <dfn>stabilizer generators</dfn>, and all their products together the <dfn>stabilizer</dfn>, because each one leaves every codeword unchanged ($C\psi = \psi$). A code defined this way is a <dfn>stabilizer code</dfn>. With $n$ qubits and $r$ independent commuting checks, each check halves the space of allowed states, which leaves $2^{n-r}$ dimensions, so the code stores $k = n - r$ qubits. "Independent" means no check is a product of the others. For example, $Z_0Z_2 = (Z_0Z_1)(Z_1Z_2)$ adds no new information. As strings, $\underline{IZZ}\,\underline{ZZI} = \underline{ZIZ}$: the strings multiply letter by letter, and on qubit 1 the two $Z$s cancel because $ZZ = I$. In bits, $(b_0 \xor b_1) \xor (b_1 \xor b_2) = b_0 \xor b_2$, so once the first two checks have been read, the answer to the third can be worked out on paper. Why each check halves the space: for each check there is a flip pattern that flips its answer and leaves every other check's answer alone. That pattern maps the states where the check answers 0 one to one onto the states where it answers 1, so the two halves have the same size. Such a pattern exists whenever the checks are independent: it is a solution of $r$ linear equations mod 2, one per check, and independent equations always have a solution. For the repetition code, $n = 3$ and $r = 2$. Of the 8 basis states, $Z_0Z_1$ answers 0 on the 4 with $b_0 = b_1$ (000, 011, 100 and 111), and $X_0$ flips only this check, swapping these 4 with the other 4. Then $Z_1Z_2$ keeps the 2 of those with $b_1 = b_2$ (000 and 111), and $X_2$ flips only $Z_1Z_2$. That leaves $2 = 2^{3-2}$ dimensions, so $k = 1$.

## Part 3: Everything becomes bits

### Step 11: Errors and checks become bit vectors and check matrices

**Problem.** Steps 9 and 10 reduced everything to counting overlaps. Write flip patterns so that this counting becomes ordinary arithmetic.

**Errors as bits.** A flip pattern on $n$ qubits is fully described by two bit vectors: $e_x$ marks which qubits get a bit flip, and $e_z$ marks which get a sign flip. A $Y$ on a qubit sets both. On three qubits, $\underline{IIX}$ (that is, $X_0$) has $e_x = (1, 0, 0)$ and $e_z = (0, 0, 0)$; $\underline{ZZI}$ ($Z_1Z_2$) has $e_x = (0, 0, 0)$ and $e_z = (0, 1, 1)$; $\underline{IIY}$ has $e_x = e_z = (1, 0, 0)$. The vectors list qubit 0 first, so they read in the opposite direction from the strings.

**Why 0 and 1, and why mod 2.** Both are forced, not chosen.

- On each qubit, each kind of flip either happens or does not.
- Doing the same flip twice undoes it ($XX = I$ and $ZZ = I$), so combining two patterns adds their vectors mod 2, which is XOR.
- Combining patterns can leave an overall factor such as $-1$ or $i$, for example $ZX = -XZ$. A factor on the whole state changes no measurement, so the two bit vectors keep everything that matters. This is not the minus sign that Step 9 relies on. Here the $-1$ multiplies the whole damaged state, and no reading can see it. In Step 9 the $-1$ appears when a check and an error swap places, and it ends up in the check's answer: $C(E\psi) = -c\,(E\psi)$ says that the damaged state has the opposite label.

**Checks as bits.** A bit-parity check is a row vector with a 1 on each qubit it covers, and so is a phase-parity check.

**Detection becomes a dot product.** By Step 9, a bit-parity check with row $h$ detects the bit flips $e_x$ exactly when $h\cdot e_x = 1 \pmod 2$, which is the overlap count mod 2. Stack all bit-parity checks as the rows of a matrix $H_Z$ and all phase-parity checks as the rows of $H_X$. These are the <dfn>check matrices</dfn>, and they give all syndrome bits at once:

$$\begin{aligned} s_Z &= H_Z\, e_x \pmod 2 \\ s_X &= H_X\, e_z \pmod 2 \end{aligned}$$

The subscripts cross for the same reason as in Step 6. $H_Z$ holds the checks written with $Z$s, the bit-parity checks, and they read $e_x$, the bit flips.

**Example.** For the repetition code, $H_Z = \smat{1 & 1 & 0 \\ 0 & 1 & 1}$. A bit flip on qubit 1 is $e_x = (0, 1, 0)$, so $s_Z = (1, 1)$, matching Step 4's table.

**This is exactly classical coding.** A classical linear code is defined by a parity-check matrix $H$ [@ibm; @gottesman], which has nothing to do with the Hadamard gate $H$ (both names are standard): a word $w$ is valid when $Hw = 0$, and an error $e$ has syndrome $He$. So a quantum code's bit-parity checks form a classical code against bit flips, and its phase-parity checks form a second classical code against sign flips. That is where the 0/1 matrices of CSS codes come from.

**General stabilizer codes.** A check may mix letters, as $\underline{IXZZX}$ does. It is then a pair of bit vectors $(h_x, h_z)$, and Step 9's count becomes $h_x\cdot e_z + h_z\cdot e_x \pmod 2$: the check's $X$s meet the error's sign flips, and its $Z$s meet the error's bit flips. A $Y$ in both the check and the error counts twice and cancels, matching the fact that $Y$ commutes with $Y$. The whole code is then one matrix with $2n$ columns. CSS codes are the special case where every check is pure $X$ or pure $Z$, so that one matrix splits into the two matrices $H_X$ and $H_Z$.

### Step 12: CSS codes: two classical codes that overlap evenly

**Problem.** Catch both bit flips and sign flips, reusing classical codes.

**Definition.** A <dfn>CSS code</dfn>, named after Calderbank, Shor and Steane [@cs96; @steane96], is a stabilizer code in which every check is pure bit-parity or pure phase-parity. It is given by two binary matrices over the same $n$ qubits:

- $H_Z$, whose rows are the bit-parity checks. They catch bit flips: $s_Z = H_Z\,e_x$.
- $H_X$, whose rows are the phase-parity checks. They catch sign flips: $s_X = H_X\,e_z$.

**The one constraint.** By Step 10, every bit-parity check and every phase-parity check must share an even number of qubits. Entry $(i, j)$ of $H_X H_Z^{\T}$ counts the qubits shared by phase-parity check $i$ and bit-parity check $j$, so the requirement is

$$H_X\, H_Z^{\T} = 0 \pmod 2$$

That is the whole contract: any pair of binary matrices that satisfies it defines a CSS code.

**What comes for free.**

- **Separate decoding.** Bit flips are decoded from $s_Z$ alone and sign flips from $s_X$ alone, each with an ordinary classical decoder. A $Y$ error is simply both.
- **Stored qubits.** $k = n - \rank(H_X) - \rank(H_Z)$, with ranks taken mod 2. This is Step 10's $k = n - r$, where $r$ counts independent rows.
- **Logical operators and distance.** A bit-flip pattern $e_x$ goes unnoticed when $H_Z\,e_x = 0$. It is harmless if it is a sum of rows of $H_X$, because then it equals a product of phase-parity checks, and every check leaves codewords unchanged (Step 10). So the logical bit flips are the $e_x$ with $H_Z\,e_x = 0$ that are not sums of rows of $H_X$. Symmetrically, the logical sign flips are the $e_z$ with $H_X\,e_z = 0$ that are not sums of rows of $H_Z$. The distance $d$ is the fewest 1s in any logical operator.

**Worked example: the Steane code.** Take the parity-check matrix of the classical Hamming $[7, 4, 3]$ code [@3b1b1; @3b1b2; @pesah], whose column for qubit $j$ is the number $j + 1$ written in binary, with the top row as the 1s digit:

$$H = \begin{pmatrix} 1 & 0 & 1 & 0 & 1 & 0 & 1 \\ 0 & 1 & 1 & 0 & 0 & 1 & 1 \\ 0 & 0 & 0 & 1 & 1 & 1 & 1 \end{pmatrix} \begin{matrix} \scriptstyle \leftarrow\ \times 1 \\ \scriptstyle \leftarrow\ \times 2 \\ \scriptstyle \leftarrow\ \times 4 \end{matrix}$$

Set $H_X = H_Z = H$.

- **Constraint.** Each row has four 1s, and each pair of rows shares two qubits, so every overlap is even and $HH^{\T} = 0 \pmod 2$.
- **Stored qubits.** $k = 7 - 3 - 3 = 1$.
- **Syndromes.** A bit flip on qubit $j$ gives $s_Z = \text{column } j$, which is $j + 1$ in binary, so the syndrome names the qubit. A sign flip does the same through $s_X$.
- **Distance.** The patterns no check sees are the 16 codewords of the classical Hamming code, the bit strings $w$ with $Hw = 0$. (These are classical codewords, not the quantum codewords of Step 4.) The harmless ones are the 8 sums of rows, which contain zero or four 1s. Every other pattern contains at least three 1s, so this is a $[[7, 1, 3]]$ code: it corrects any single bit flip, sign flip or both on any one qubit.

**What is forced and what is chosen**

| Ingredient | Forced or chosen | Why |
| --- | --- | --- |
| Entries are 0 or 1, arithmetic mod 2 | Forced | Each flip happens or not, and a flip done twice cancels (Step 11) |
| Designing against bit flips and sign flips only | Forced | Every error is a sum of flip patterns, and reading the syndrome selects patterns (Steps 2 and 5) |
| Checks are parity questions about flip patterns | Chosen, but natural | Other kinds of quantum codes exist, but most codes in use are stabilizer codes |
| Checks overlap evenly (they commute) | Forced | Otherwise no codeword can be definite for all checks (Step 10) |
| Each check is pure bit-parity or pure phase-parity | Chosen | The CSS restriction: it reuses classical codes and decoders and decodes the two kinds of flip separately |
| The actual entries of $H_X$ and $H_Z$ | Constructed | The recipes in Step 13 |

## Part 4: The map of code families

### Step 13: Where check matrices come from: three recipes

**Problem.** Find $H_X$ and $H_Z$ that satisfy $H_X H_Z^{\T} = 0$ and also give many stored qubits (large $k$), a large distance (large $d$), and few qubits per check, which keeps the check circuits cheap. Every named CSS family is a recipe that guarantees the constraint by construction and then searches for good $k$ and $d$.

**Recipe 1: one classical code that overlaps itself evenly.** Choose a classical $H$ in which every row has an even number of 1s and every pair of rows shares an even number of positions, so $HH^{\T} = 0$. Such a code is called <dfn>self-orthogonal</dfn>. Set $H_X = H_Z = H$. The Steane code (Step 12) is built this way from the Hamming code, and color codes also have $H_X = H_Z$.

**Recipe 2: geometry.** Draw a grid on a surface and put a qubit on every edge. At each vertex, place a phase-parity check on the edges that touch it. On each face, place a bit-parity check on the edges around it. A face's edges form a closed loop, and a loop that passes through a vertex enters and leaves it, so it touches each vertex 0 or 2 times. Every face check and vertex check therefore share 0 or 2 qubits, and the constraint holds automatically.

In matrix form, $H_X$ is the vertex-to-edge incidence matrix, with one row per vertex, one column per edge, and a 1 wherever the vertex touches the edge. $H_Z$ is the face-to-edge incidence matrix, built the same way with one row per face. Mathematicians call these incidence maps boundary maps, and the constraint becomes the topological fact that the boundary of a boundary is empty. Such a pair of maps is called a chain complex, and every CSS code can be read as one. On a torus this recipe gives Kitaev's toric code [@kitaev03], which stores 2 qubits; on a flat patch it gives the surface code.

**Recipe 3: products of two classical codes.** The hypergraph product of Tillich and Zémor [@tz14] takes any two classical parity-check matrices, $H_1$ of size $m_1\times n_1$ and $H_2$ of size $m_2\times n_2$, and builds the two check matrices below. In them, $I_n$ is the $n\times n$ identity matrix, $\otimes$ is the tensor product from Conventions applied to 0/1 matrices, and $[A \mid B]$ puts $A$ and $B$ side by side:

$$\begin{aligned} H_X &= \big[\, H_1 \otimes I_{n_2} \;\big|\; I_{m_1} \otimes H_2^{\T} \,\big] \\ H_Z &= \big[\, I_{n_1} \otimes H_2 \;\big|\; H_1^{\T} \otimes I_{m_2} \,\big] \end{aligned}$$

Counting the columns, the code has $n_1n_2 + m_1m_2$ qubits. To check the constraint, multiply block by block, $[A \mid B]\,[C \mid D]^{\T} = AC^{\T} + BD^{\T}$, and use the product rule from Conventions:

$$\begin{aligned} H_X H_Z^{\T} &= (H_1 \otimes I_{n_2})(I_{n_1} \otimes H_2^{\T}) \\ &\quad + (I_{m_1} \otimes H_2^{\T})(H_1 \otimes I_{m_2}) \\ &= H_1\otimes H_2^{\T} + H_1\otimes H_2^{\T} \\ &\quad \text{(two equal terms cancel mod 2)} \\ &= 0 \pmod 2. \end{aligned}$$

The constraint holds whatever the input codes are.

The key instance: <mark>the product of two repetition codes is the surface code.</mark> With the open repetition code on $d$ bits ($d - 1$ checks between neighbours), the product has $d^2 + (d-1)^2$ qubits and is the planar surface code with $k = 1$ and distance $d$. With the cyclic repetition code, where the last bit, bit $d - 1$, also neighbours bit 0, the product is the toric code. So the familiar sequence "repetition code, then surface code" is a single product step, and the surface code inherits its structure from the repetition code. The rotated surface code used in many experiments, such as $[[25, 1, 5]]$ for $d = 5$, is a more compact cousin of the planar code with the same distance. It is not literally a hypergraph product.

**Bivariate bicycle (BB) codes.** These codes [@bravyi24] take two square matrices $A$ and $B$, each a sum of a few shift matrices. A shift matrix moves every position on a grid by the same step, wrapping around at the edges like a torus, so it is a permutation matrix. Shifts commute with each other, so $AB = BA$. Set $H_X = [A \mid B]$ and $H_Z = [B^{\T} \mid A^{\T}]$. By the block rule above, $H_X H_Z^{\T} = AB + BA = 2AB = 0 \pmod 2$. Their best-known example, the $[[144, 12, 12]]$ "gross" code, stores 12 qubits at distance 12 using 144 data qubits plus 144 scratch qubits, one per check. The authors estimate the surface code would need nearly 3,000 physical qubits for the same protection.

**One job, three recipes.** All three recipes produce a pair of matrices with even overlaps. They differ in the $k$, $d$ and check sizes they can reach. Lifted-product and balanced-product codes extend Recipe 3 further.

### Step 14: Boundaries and logical operators

**Problem.** What is a "boundary" of a surface code, and why does it decide which errors are dangerous?

**Start classical.** Take the open repetition code on $d$ bits, with one check between each pair of neighbouring bits, and flip a run of consecutive bits.

- A run in the middle, bits $i$ to $j$, lights only the two checks at its ends. Every check inside the run sees two flipped bits, an even overlap, so it stays quiet.
- A run that touches an end of the chain, bits 0 to $j$, lights only one check, because there is no check beyond bit 0 to notice that end.
- A run covering the whole chain lights nothing, and turns $00\cdots0$ into $11\cdots1$. That is the logical bit flip.

The two ends of the chain are <dfn>boundaries</dfn>: places where a run of flips can stop without any check noticing. A logical operator is a run from one boundary to the other, and the distance is its length, $d$. In the cyclic repetition code there are no ends: every run lights two checks, and the only silent run goes all the way around.

**The same story in two dimensions.** In the surface code, a connected chain of flips lights only the checks at its two ends, because every check along the middle of the chain overlaps it on two qubits.

- **On a torus.** There are no boundaries. A chain with no ends is silent. If it can be shrunk away without crossing anything, it is a product of checks and harmless. If it wraps around the torus, it is a logical operator. The two ways of wrapping give the toric code's 2 stored qubits.
- **On a flat patch.** The edges of the patch are boundaries where some checks are cut short. There are two kinds. Along one kind, bit-flip chains can end unseen; along the other, sign-flip chains can. Physicists call them rough and smooth boundaries. A logical bit flip is a bit-flip chain stretching between the two boundaries of its kind, a logical sign flip stretches between the other two, and the distance is the width of the patch.

**The product view explains where boundaries come from.** The planar surface code is the product of two open repetition codes (Step 13), and its boundaries are inherited from the ends of those two chains. The toric code is the product of two cyclic repetition codes, which have no ends, so it has no boundaries.

**Logical operators in general.** A logical operator is a flip pattern that no check notices and that is not itself a product of checks. In matrix terms (Step 12), a logical bit flip is an $e_x$ with $H_Z\,e_x = 0$ that is not a sum of rows of $H_X$. The pictures above are this statement drawn on a lattice: "no check notices" means a chain with no visible ends, and "not a product of checks" means a chain that cannot be shrunk away, because it wraps around or runs between boundaries.

### Step 15: How the code families relate

**Problem.** Stabilizer, CSS, surface, toric, Steane and BB codes are usually met one at a time. How do they fit together?

**Two restrictions, then recipes.**

- **Stabilizer codes**: the checks are commuting parity questions about flip patterns (Step 10). Some are not CSS, such as the $[[5, 1, 3]]$ code, the smallest code that corrects any single error, whose checks include $\underline{IXZZX}$. The XZZX surface code is a variant of the surface code with mixed checks.
- **CSS codes**: stabilizer codes whose checks are pure bit-parity or pure phase-parity, given by $H_X$ and $H_Z$ with $H_X H_Z^{\T} = 0$ (Step 12).
- **Families inside CSS**: named by the recipe that produced the pair of matrices (Step 13), which is one self-orthogonal code, geometry, or a product of classical codes.

The families overlap. The surface code is both a geometric code and a product code, and color codes are both geometric and self-orthogonal. So the map is not a tree: it is one constraint with several ways of meeting it, drawn in the figure below.

| Code | Kind | Recipe | Parameters |
| --- | --- | --- | --- |
| 3-qubit repetition code | CSS, bit-parity checks only | A classical code used directly | Protects against bit flips only |
| Shor code | CSS | Two repetition codes nested | $[[9, 1, 3]]$ |
| Steane code | CSS | One self-orthogonal code (Hamming) | $[[7, 1, 3]]$ |
| Toric code | CSS | Geometry on a torus; product of two cyclic repetition codes | $[[2L^2, 2, L]]$ on an $L\times L$ grid |
| Planar surface code | CSS | Geometry on a patch; product of two open repetition codes | $[[d^2 + (d-1)^2, 1, d]]$ |
| Rotated surface code | CSS | Geometry, compact layout | $[[d^2, 1, d]]$ |
| BB "gross" code | CSS | Two-block product of commuting shifts | $[[144, 12, 12]]$ |
| $[[5, 1, 3]]$ code | Stabilizer, not CSS | Mixed checks | $[[5, 1, 3]]$ |

**Check yourself.** Each question below should now have a short answer, and the step in brackets holds it.

1. What does it mean to "measure $Z_0Z_1$", and which qubits get read? (Steps 3 and 8)
2. Why does reading the syndrome not destroy the encoded data? (Steps 3 and 4)
3. Why does a continuous error not need a continuous correction? (Step 5)
4. Why does a $Z$-type check catch $X$ errors? (Steps 6, 7 and 9)
5. Why must every $X$-type and $Z$-type check overlap on an even number of qubits? (Step 10)
6. Why do check matrices contain only 0s and 1s? (Step 11)
7. Where do the check matrices of a given CSS code come from? (Steps 12 and 13)
8. What is a boundary of a surface code? (Step 14)

&#91;embedded content: code families · one constraint, three recipes\]

Stabilizer codes contain CSS codes. Inside CSS, a family is named by the recipe that produced H\_X and H\_Z, and some codes are reached by two recipes.

## Glossary

| Term used here | What it means computationally | Physics name or notation | Step |
| --- | --- | --- | --- |
| Bit flip | NOT on one qubit | $X$, an $X$ error | 2 |
| Sign flip | Multiply the $\ket{1}$ part of a qubit by $-1$ | $Z$, a $Z$ error, a phase flip | 2 |
| Both flips | Bit flip and sign flip together | $Y = iXZ$ | 2 |
| Flip pattern | For each qubit: nothing, bit flip, sign flip or both, e.g. $\underline{IIX}$ | Pauli string, Pauli operator | 2 |
| Error | A flip pattern hitting the data, or a weighted sum of them | Pauli error | 2 |
| Check | A parity question about some qubits, asked by a circuit | Stabilizer generator | 3 |
| Bit-parity check | XOR of the bit values of some qubits | $Z$-type check, e.g. $Z_0Z_1$ | 3 |
| Phase-parity check | XOR of the $\pm$ values of some qubits | $X$-type check, e.g. $X_0X_1$ | 6 |
| Scratch qubit | Fresh qubit that receives the parity and is the only one read | Ancilla | 3 |
| Definite answer | The scratch bit reads the same every time | Eigenvector, eigenvalue $\pm 1$ | 3, 8 |
| Syndrome | The list of all check results | Syndrome | 3, 4 |
| Codeword | Valid encoded state: every check answers 0 | Element of the code space | 4 |
| Decoder | Rule that maps a syndrome to the flip pattern to undo | Decoder | 4 |
| Logical operator | Flip pattern no check notices that still changes the data | Logical $X$, logical $Z$ | 4, 12, 14 |
| Distance | Fewest flips in any logical operator | $d$ in $[[n, k, d]]$ | 4 |
| Discretization | Reading the syndrome turns any error into flip patterns | Discretization of errors | 5 |
| Basis change | Hadamard, which swaps the 0/1 basis and the $\pm$ basis | $H$ | 6 |
| Projection | The part of the data that a reading keeps | Projector, projective measurement | 7 |
| Question matrix | Gate that keeps one answer's states and negates the other's, $C = P_+ - P_-$ | Observable | 7 |
| Ask question $C$ | Run the scratch-qubit circuit for $C$ and read the scratch | Measure $C$ | 3, 7 |
| Hadamard test | Circuit that moves the sign of $C$ onto a scratch qubit | Phase kickback | 7 |
| Anticommute | $CE = -EC$: error $E$ flips check $C$'s answer | Anticommutation | 9 |
| Commuting checks | Checks that can all be definite on one state | Commuting observables | 10 |
| Stabilizer | All checks and their products; each leaves codewords unchanged | Stabilizer group | 10 |
| Check matrix | 0/1 matrix whose rows are checks | Parity-check matrix, $H_X$ and $H_Z$ | 11 |
| CSS code | Pure bit-parity and pure phase-parity checks with $H_X H_Z^{\T} = 0$ | Calderbank–Shor–Steane code | 12 |
| $[[n, k, d]]$ | Qubits used, qubits stored, distance | Code parameters | 4, 12 |
| Boundary | Edge of a patch where a chain of flips can end unnoticed | Rough or smooth boundary | 14 |

## References

REFLIST
