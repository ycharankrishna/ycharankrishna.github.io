from figures import *
from data import neuron, coverage
A = dict
BITS = [int(b) for b in '01001011']
def letter(kind):
    if kind == 'uart':
        ev = [(0, 1), (1, 0)] + [(2 + i, b) for i, b in enumerate(BITS[::-1])] + [(10, 1)]
        return waves([('TX', 'hot', ev), ('meaning', 'bus', [(0, None), (1, 'S')] + [(2 + i, b) for i, b in enumerate(BITS[::-1])] + [(10, 'P'), (11, None)])], 12, 'UART waveform for the letter K: a low start bit, then 1 1 0 1 0 0 1 0, lowest bit first, then a high stop bit.', 'UART sends K as ten bits: a start bit (S), eight data bits with the lowest first, and a stop bit (P).')
    if kind == 'spi':
        clk = [(0, 0)] + [q for i in range(8) for q in ((1.5 + i, 1), (2 + i, 0))]
        return waves([('CS', 'bit', [(0, 1), (.5, 0), (9.5, 1)]), ('SCLK', 'bit', clk), ('MOSI', 'hot', [(0, 0)] + [(1 + i, b) for i, b in enumerate(BITS)] + [(9, 0)]), ('meaning', 'bus', [(0, None)] + [(1 + i, b) for i, b in enumerate(BITS)] + [(9, None)])], 10, 'SPI waveform for the letter K. Chip select goes low, and eight clock pulses carry 0 1 0 0 1 0 1 1, highest bit first.', 'SPI sends the same letter with eight clock pulses. The receiver reads MOSI each time the clock rises.')
    addr, scl, sda, mean = [1, 0, 1, 0, 0, 0, 0, 0], [(0, 1), (.8, 0)], [(0, 1), (.4, 0)], [(0, 'S')]
    for i, b in enumerate(addr + [0] + BITS + [0]): t = 1 + i; scl += [(t + .3, 1), (t + .8, 0)]; sda.append((t + .05, b)); mean.append((t, 'A' if i in (8, 17) else b))
    return waves([('SCL', 'bit', scl + [(19.3, 1)]), ('SDA', 'hot', sda + [(19.05, 0), (19.6, 1)]), ('meaning', 'bus', mean + [(19, 'P')])], 20, 'I2C waveform. After a start, the address 1010000 and a write bit are sent, the device acknowledges, then the letter K follows and is acknowledged, and a stop ends the message.', 'I2C needs only two wires. S is the start, A is an answer from the device, and P is the stop. The first eight bits are the address 0x50 and the write bit.')

def dots():      # eight partial products shrinking to two rows
    def make(tall):
        steps = [(8, 'Eight rows'), (6, 'Six'), (4, 'Four'), (3, 'Three'), (2, 'Two')]; W = 350 if tall else 1160; o = ''; y = 30
        if tall: 
            for k, (n, t) in enumerate(steps):
                o += text(0, y + (n - 1) * 6.5 + 5, t, 14, INK)
                for r in range(n):
                    for c in range(8 if k == 0 else 15): x = 110 + (c + (7 - r if k == 0 else 0)) * 15.6; o += f'<circle cx="{x:.1f}" cy="{y + r * 13}" r="4.4" fill="{BLUE}" fill-opacity="{.45 + .13 * k}"/>'
                y += n * 13 + 26
            return W, y - 8, o
        cw = W / 5
        for k, (n, t) in enumerate(steps):
            x0 = k * cw; o += text(x0 + 2, 190, t, 16, INK)
            for r in range(n):
                for c in range(8 if k == 0 else 15): x = x0 + 8 + (c + (7 - r if k == 0 else 0)) * 13; o += f'<circle cx="{x:.1f}" cy="{12 + r * 19}" r="4.6" fill="{BLUE}" fill-opacity="{.45 + .13 * k}"/>'
        return W, 200, o
    return pair(make, 'Eight rows of bits shrink to six, four, three and then two rows.', 'Each dot is one bit to add. A layer of carry-save adders turns every three rows into two, so eight rows need four layers.')

def bars(rows, label, cap, unit=''):
    def make(tall):
        W, rh = (350, 58) if tall else (1160, 62); left = 0 if tall else 250; top = max(v for _, v, _ in rows); o = ''
        for i, (n, v, s) in enumerate(rows):
            y = 4 + i * rh; full = (W - left - (112 if tall else 150)); w = max(3, v / top * full); o += text(0, y + (14 if tall else 27), n, 15 if tall else 17, INK); y1 = y + (24 if tall else 8); h = 18 if tall else 28
            o += f'<path d="M{left} {y1}h{w - 4:.1f}q4 0 4 4v{h - 8}q0 4-4 4h-{w - 4:.1f}z" fill="{BLUE if i == len(rows) - 1 or len(rows) == 3 else SOFT}"/>' + text(left + w + 12, y1 + h / 2 + 6, s, 15 if tall else 17, INK)
        return W, 8 + rh * len(rows), o
    return pair(make, label, cap)

def cage():       # four packets waiting for one another, and the forbidden turn
    def make(tall):
        W, H = (350, 520) if tall else (1160, 330); mk = 'cgt' if tall else 'cgw'; o = f'<defs><marker id="{mk}" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1 7 4 1 7" fill="none" stroke="#f3f5f8" stroke-width="1.4"/></marker></defs>'
        def ring(x, y, cut):
            q, P = '', [(x, y), (x + 170, y), (x + 170, y + 170), (x, y + 170)]
            for i, (a, b) in enumerate(P):
                c, d = P[(i + 1) % 4]; dx, dy = (c > a) - (c < a), (d > b) - (d < b)
                if cut and i == 3: q += f'<path d="M{a + dx * 24} {b + dy * 24}L{c - dx * 100} {d - dy * 100}" stroke="{WARM}" stroke-width="2.5"/><path d="M{x - 9} {y + 76}l18 18m0-18l-18 18" stroke="{WARM}" stroke-width="2.5"/>'
                else: q += f'<path d="M{a + dx * 24} {b + dy * 24}L{c - dx * 27} {d - dy * 27}" stroke="{BLUE}" stroke-width="2.5" marker-end="url(#{mk})"/>'
            for a, b in P: q += f'<rect x="{a - 20}" y="{b - 20}" width="40" height="40" rx="10" fill="#0b0e13" stroke="{LINE}" stroke-width="1.4"/>'
            return q
        if tall: return W, H, o + ring(90, 26, 0) + text(175, 242, 'Everyone waits, nothing moves', 15, INK, 'middle') + ring(90, 290, 1) + text(175, 506, 'One turn forbidden, no circle', 15, INK, 'middle')
        return W, H, o + ring(200, 40, 0) + text(285, 275, 'Everyone waits, nothing moves', 17, INK, 'middle') + ring(790, 40, 1) + text(875, 275, 'One turn forbidden, no circle', 17, INK, 'middle')
    return pair(make, 'Two drawings of four routers in a square. In the first, four packets wait for each other in a circle. In the second, one turn is not allowed, so the circle cannot close.', 'Left: a deadlock. Right: a routing rule that forbids one of the turns. The circle can never close, so some packet can always move.'.replace('Left', 'First').replace('Right', 'Second'))

q = neuron(); from projects import N1
cv = coverage(); COV = chart([('Random only', WARM, cv['random'], ((760, 86, 'start'), (820, 78, 'start'))), ('Random, then aimed', BLUE, cv['steered'], ((470, 105, 'start'), (560, 105, 'start')))], (0, 1800), (0, 112), (0, 300, 600, 900, 1200, 1500, 1800), (0, 25, 50, 75, 100), 'tests run', 'bins covered, %',
    f'Line chart. Random tests alone reach all 256 bins after {cv["full_random"]:,} tests. When half the tests aim at the gaps after the first 256, it takes {cv["full_steered"]}.', f'A simulation with 256 equally likely bins. Random tests alone needed {cv["full_random"]:,} tests here. Aiming half of them at the gaps after the first 256 tests needed {cv["full_steered"]}.', unit=(' tests', '%'))
ARTICLES = [
A(id='buses', pic='buses', alt='Rendered circuit board with chips, and light moving along the copper traces', title='UART, SPI and I2C, one letter at a time', stand='Three ways to send the letter K from one chip to another, and how to choose between them.', date='2026-12-26', refs=[], body=[
 '<p>Chips on a board talk to each other all day, and very often they use one of three simple protocols. The easiest way to understand them is to send the same letter through each one. In ASCII, K is 75, or <b>01001011</b> in binary.</p>',
 '<h2>UART: agree on the speed first</h2>', '<p>UART needs one wire in each direction and no clock. Both sides agree on a speed beforehand, for example 115,200 bits per second. The line rests high. When it falls, the receiver knows a byte is coming and samples the middle of each bit.</p>', letter('uart'),
 '<p>Two of every ten bits only mark the start and the stop, so 115,200 bits per second carry 11,520 bytes. The two clocks don’t have to match exactly, because the receiver starts counting afresh at every start bit.</p>',
 '<h2>SPI: bring a clock</h2>', '<p>In SPI, the controller sends a clock along with the data. That makes it fast and easy to build: the receiver is little more than a shift register. Data can also flow back at the same time on a second line, MISO.</p>', letter('spi'),
 '<p>The price is wires. Every extra device usually needs its own chip select line. It is also worth checking the clock mode in the datasheet, because devices differ on which clock edge they read.</p>',
 '<h2>I2C: give everyone an address</h2>', '<p>I2C shares two wires between many devices. Each message begins with an address, and the device that recognises it answers by pulling the data line low.</p>', letter('i2c'),
 '<p>No device ever drives the lines high. They only pull them low or let go, and resistors bring them back up. That makes sharing safe, and it also limits the speed: common rates are 100 kHz, 400 kHz and 1 MHz.</p>',
 '<h2>Try it with your own letter</h2>', '<div data-demo="buses" id="demo"></div>',
 '<h2>Which one to choose</h2>', '<div class="scroll"><table><thead><tr><th scope="col">Protocol</th><th scope="col">Wires</th><th scope="col">Good for</th></tr></thead><tbody><tr><th scope="row">UART</th><td>2</td><td>Two devices, logs, debugging, GPS and Bluetooth modules</td></tr><tr><th scope="row">SPI</th><td>4, plus 1 for each extra device</td><td>Displays, memory, fast converters</td></tr><tr><th scope="row">I2C</th><td>2, shared</td><td>Many slow devices, such as sensors</td></tr></tbody></table></div>',
 '<p>When I test a peripheral, I like to begin with one known byte on the waveform, exactly like the K above. If that looks right, most of what follows is easier.</p>'.replace('When I test a peripheral, I like to begin with', 'When testing a peripheral, a good first step is')]),
A(id='multiplier', pic='multiplier', alt='Rendered chip block with an eight by eight grid of glowing blue cells', title='How a chip multiplies two numbers', stand='Long multiplication, a clever way to add, and one small design you can run in your browser.', date='2026-12-26', body=[
 '<p>A chip multiplies much as we do on paper. Take the first number, multiply it by each digit of the second, shift, and add up the rows. In binary this is even easier, because each digit is 0 or 1. A row is either the number itself or nothing.</p>', '<p>For 8 × 8 bits, that gives eight rows. Making them is easy: 64 AND gates are enough. Adding them quickly is the interesting part.</p>',
 '<h2>Do not carry yet</h2>', '<p>When we add two numbers, a carry may have to travel through every digit. Doing that seven times, one row after another, is slow.</p>', '<p>A <b>carry-save adder</b> avoids the wait. It takes three rows and gives back two: one with the sums and one with the carries. No carry travels sideways, so it takes the same short time for 8 bits or for 80.</p>', dots(),
 '<p>After four layers, two rows are left. Only then does one ordinary addition, with travelling carries, give the final product.</p>',
 '<h2>In Verilog</h2>', '<p>The carry-save adder is two lines:</p>', '<pre tabindex="0"><code>assign sum   = a ^ b ^ c;\nassign carry = {((a &amp; b) | (a &amp; c) | (b &amp; c))} &lt;&lt; 1;</code></pre>', '<p>The design below cuts the work into three pipeline stages, so a new pair of numbers can enter on every clock. It becomes 464 gates and 61 flip-flops. Please change the numbers and watch the signals settle.</p>', '<div data-demo="multiplier" id="demo"></div>',
 '<h2>What precision costs</h2>', '<p>In a CMOS chip, a signal that changes uses energy. So counting changes gives a first idea of the effort, although it is not a power measurement. Over 20,000 random pairs, dropping the lowest bits of both numbers made a clear difference:</p>',
 bars([('All 8 bits', 343, '343 changes'), ('Upper 6 bits', 212.6, '213 changes'), ('Upper 4 bits', 83.9, '84 changes')], 'Bar chart of signal changes per product: 343 with 8 bits, 213 with 6 bits, 84 with 4 bits.', 'Average signal changes per product, counted in the simulated gates.'),
 '<p>There is no free lunch: the average error is about 7% with six bits and 25% with four. That may be fine for a neural network or an image, and it is not fine for a bank balance. Choosing between them while the chip runs is the idea behind my <a href="../projects/multiplier.html">self-optimizing multiplier</a>.</p>',
 '<h2>Checking it</h2>', '<p>An 8 × 8 multiplier is small enough to test completely. The testbench tries every pair of numbers at all three precisions, 196,608 products in total, and all of them match. The <a href="../lab/mul8/mul8.v">design</a> and its <a href="../lab/mul8/mul8_tb.v">testbench</a> are here if you would like to read them.</p>']),
A(id='events', pic='events', alt='Rendered chip block with violet cells joined by thin bright wires', title='Why a spiking neuron does not need time steps', stand='A quiet neuron follows a curve that we can solve. So the next spike can be calculated, and the waiting can be skipped.', date='2026-12-26', body=[
 '<p>A spiking neuron is a little like a leaking bucket. Current flows in, some of it leaks away, and when the level reaches a threshold the neuron fires and starts again from empty.</p>', '<p>The usual way to simulate it is to move forward in small steps, perhaps 0.1 ms each, and check the level every time. It works, but most checks only find that nothing has happened.</p>',
 '<h2>Solve it once</h2>', '<p>With a steady input <i>I</i>, the level <i>v</i> follows a known curve. We can turn that curve around and ask when it reaches the threshold <i>θ</i>:</p>', '<p class="math" role="math" aria-label="t equals minus tau times the natural logarithm of theta minus I, divided by v minus I">t = −τ · ln( (θ − I) / (v − I) )</p>', '<p>That is one logarithm, and the answer is not tied to any grid of time steps. If the input is too weak to ever reach the threshold, there is no spike to wait for.</p>', N1,
 '<h2>Keep a list of what comes next</h2>', '<p>In a network, every neuron has its own next spike time. The simulator keeps them in a queue, jumps to the earliest one, and updates only the neurons that this spike touches. Then it calculates their new times and looks at the queue again. This is the idea behind <a href="../projects/nemus.html">NEMUS</a>.</p>',
 '<h2>See it work</h2>', '<p>The network below has 64 hidden neurons and 10 output neurons. Please draw a digit.</p>', '<div data-demo="digits" id="demo"></div>', '<p>To read one digit for 200 ms, it needs about 7,500 neuron updates. Moving all 74 neurons in steps of 0.1 ms would need 148,000.</p>',
 bars([('Steps of 0.1 ms', 148000, '148,000'), ('Events only', 7477, 'about 7,500')], 'Bar chart: 148,000 neuron updates with steps, about 7,500 with events.', 'Neuron updates for one digit over 200 ms, averaged over 10,000 test digits.'),
 '<h2>When it does not help</h2>', '<p>If nearly every neuron fires all the time, the queue becomes the slow part and simple steps may win. And some neuron models have no neat solution, so they need small steps after all. Events are a good fit when a network is mostly quiet, and that is how spiking hardware likes to work.</p>']),
A(id='noc', pic='noc', alt='Rendered chip block showing a mesh of glowing routers joined by pairs of wires', title='How packets find another way inside a chip', stand='A chip with many cores has its own road network. Here is how messages move through it, and what happens when a road is closed.', date='2026-12-26', body=[
 '<p>With two or three cores, one shared bus is enough. With dozens, everyone waits for the same wires. So larger chips often use a <b>network-on-chip</b>: a small router beside each core, joined to its neighbours in a grid. A message is cut into packets, and each packet hops from router to router.</p>',
 '<h2>The simple rule</h2>', '<p>The best-known rule is called XY routing. Go along the row until you reach the right column, then go along the column. It needs very little hardware, and it can never get stuck in a circle. But it is a fixed route. If one place is crowded or broken, packets still go there.</p>',
 '<h2>Looking around first</h2>', '<p>An adaptive router has a choice. Of the neighbours that bring the packet closer, it picks the one that is least busy. Please block a few paths and watch the bright packet find its way.</p>', '<div data-demo="noc" id="demo"></div>',
 '<h2>Freedom needs a rule</h2>', '<p>Choice brings a new danger. Imagine four packets at the corners of a square, each waiting for the space that the next one holds. Nobody can move. This is a <b>deadlock</b>.</p>', cage(),
 '<p>One answer is the turn model, published by Glass and Ni in 1992. It forbids just enough turns that no circle can form, and leaves the rest free. Another is to keep a spare lane, a virtual channel, that always follows the simple rule. The demo above leaves this part out to stay easy to follow. Real routers cannot.</p>',
 '<h2>What to measure</h2>', '<p>An empty network looks fast whatever the rule. The useful question is how the delay grows as traffic grows, and how much area the smarter router needs. I worked on both in the <a href="../projects/riscv-noc.html">RISC-V NoC project</a>.</p>']),
A(id='coverage', pic='coverage', alt='Rendered chip socket where most contact pins glow and some are still dark', title='What functional coverage can tell you, and what it cannot', stand='Random tests are quick to write. Coverage shows what they have visited, and where to look next.', date='2026-12-26', body=[
 '<p>We can’t test everything. A simple bus transfer with a 32-bit address and 32-bit data already has 2<sup>64</sup> combinations. So in verification we let the computer choose random but legal values, and we keep a list of the situations we care about. That list is <b>functional coverage</b>.</p>',
 '<h2>Write down what matters</h2>', '<p>In SystemVerilog, a covergroup sorts what happened into bins. This one asks whether an APB interface has seen reads and writes in each part of its address range:</p>', '<pre tabindex="0"><code>covergroup apb_cg @(posedge clk iff done);\n  addr: coverpoint paddr[7:0] {\n    bins low  = {[0:63]};\n    bins mid  = {[64:191]};\n    bins high = {[192:255]};\n  }\n  kind: coverpoint pwrite {\n    bins read  = {0};\n    bins write = {1};\n  }\n  addr_x_kind: cross addr, kind;\nendgroup</code></pre>', '<p>The last line matters most. It is not enough to see every address range and both kinds of transfer. We want to see each combination.</p>',
 '<h2>The last few bins are the slow ones</h2>', '<p>Random tests cover a lot at the beginning and very little at the end. With 256 equally likely bins, half are covered after about 180 tests. All of them take about 1,570 on average, because the last empty bins are hit only by luck.</p>', COV,
 '<p>So it helps to look at the gaps, and then guide the random values toward them. Tighten a constraint, add a weight, or write one direct test. In the simulation above, that needed about a quarter of the tests.</p>',
 '<h2>What it cannot tell you</h2>', '<ul class="plain"><li><b>It does not say the answer was right.</b> A bin fills when something happens, even if the design gave the wrong result. That is the job of the scoreboard and the assertions.</li><li><b>It does not know what you forgot.</b> If nobody wrote a bin for back-to-back writes, 100% says nothing about them.</li><li><b>It does not replace code coverage.</b> Untouched lines of RTL can show a situation that is missing from the plan.</li></ul>',
 '<h2>Try it</h2>', '<p>This is the small 8-bit multiplier from <a href="multiplier.html">another article</a>. Break one of its gates, then let random tests look for the fault. The map shows which numbers they have tried. Most faults show up early. A few need a hundred tests or more, and some never change an answer at all.</p>', '<div data-demo="bug" id="demo"><noscript>This demo needs JavaScript.</noscript></div>', '<p>I find it helpful to read coverage as a map. It shows where we have been. Whether we looked carefully while we were there is a separate question.</p>'.replace('I find it helpful to read coverage as a map.', 'It helps to read coverage as a map.')]),
]
