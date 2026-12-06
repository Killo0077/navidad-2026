"""Composición original: Un secreto desde Irlanda.

Vals instrumental de celesta, arpa, cuerdas y flauta; 32 compases a 90 BPM.
Genera un WAV estéreo con reverberación circular para repetirlo en bucle.
Necesita numpy y scipy. El MP3 final ya viene incluido en la web.
"""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parent.parent
RATE = 44100
BEAT = 60 / 90
BAR = BEAT * 3
LENGTH = 32 * BAR
N = round(RATE * LENGTH)
mix = np.zeros((N, 2), dtype=np.float64)
rng = np.random.default_rng(20261206)

def frequency(note):
    return 440 * 2 ** ((note - 69) / 12)

def place(wave, start, gain, pan=0):
    offset = round(start * RATE) % N
    positions = (offset + np.arange(len(wave))) % N
    mix[positions, 0] += wave * gain * np.sqrt((1 - pan) / 2)
    mix[positions, 1] += wave * gain * np.sqrt((1 + pan) / 2)

def celesta(note, duration=2.8):
    t = np.arange(round(duration * RATE)) / RATE
    f = frequency(note)
    wave = np.zeros_like(t)
    for ratio, level, decay in [(1, 1, 1.65), (2, .28, 1.15), (3.99, .13, .52), (5.43, .035, .2)]:
        wave += level * np.cos(2 * np.pi * f * ratio * t) * np.exp(-t / decay)
    wave *= (1 - np.exp(-t / .003)) * np.minimum(1, (duration - t) / .12)
    return wave

def harp(note, duration=2.6):
    t = np.arange(round(duration * RATE)) / RATE
    f = frequency(note)
    wave = sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (1.2 + h * .4)) / h ** 1.25 for h in range(1, 8))
    return wave * (1 - np.exp(-t / .006)) * np.minimum(1, (duration - t) / .13)

def strings(note, duration=3.0, phase=0):
    t = np.arange(round(duration * RATE)) / RATE
    f = frequency(note)
    vibrato = .0018 * np.sin(2 * np.pi * 4.7 * t + phase)
    wave = np.zeros_like(t)
    for detune in [-.0018, .0012]:
        oscillator_phase = 2 * np.pi * f * ((1 + detune) * t + vibrato / 5)
        for harmonic in range(1, 7):
            wave += np.sin(oscillator_phase * harmonic + phase) / harmonic ** 1.9
    attack = np.minimum(1, t / .5)
    release = np.minimum(1, (duration - t) / .95)
    return wave * attack * release * .5

def flute(note, duration=1.6):
    t = np.arange(round(duration * RATE)) / RATE
    f = frequency(note)
    phase = 2 * np.pi * f * t + .18 * np.sin(2 * np.pi * 5 * t)
    wave = np.sin(phase) + .11 * np.sin(2 * phase) + .035 * np.sin(3 * phase)
    return wave * np.minimum(1, t / .13) * np.minimum(1, (duration - t) / .4)

# Progresión en re menor con colores de si bemol, sol menor y dominante.
chords = [
    [50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 55, 58], [45, 52, 55, 61],
    [53, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62], [45, 52, 57, 61],
    [43, 50, 58, 62], [50, 57, 62, 65], [51, 58, 63, 67], [45, 52, 55, 61],
    [46, 53, 58, 65], [48, 55, 60, 64], [43, 50, 58, 62], [45, 52, 57, 61],
]
theme_a = [
    [77, 81, 74, None, 76, 79], [82, None, 81, 77, 74, None],
    [79, 82, 86, 84, 82, None], [85, 81, 79, None, 76, 73],
    [81, 77, 74, 77, 81, 86], [84, None, 79, 76, 79, None],
    [82, 86, 89, 86, 82, 77], [85, None, 81, 79, 76, None],
]
theme_b = [
    [86, None, 82, 79, 77, 79], [81, 86, 89, None, 88, 86],
    [87, 82, 79, 82, 87, 91], [88, None, 85, 81, 79, 76],
    [89, 86, 82, None, 77, 82], [88, 84, 79, None, 76, 79],
    [86, 82, 79, 77, 74, None], [85, 81, 76, None, 73, 76],
]

for bar in range(32):
    start = bar * BAR
    chord = chords[bar % 16]
    section = bar // 8
    pattern = (theme_a if section in [0, 2] else theme_b)[bar % 8]
    if section == 3:
        pattern = [note - 12 if note is not None and index < 3 else note for index, note in enumerate(pattern)]
    for step, note in enumerate(pattern):
        if note is not None:
            place(celesta(note), start + step * BEAT / 2, .18 if step % 2 == 0 else .13, .12 * np.sin(bar))
    for step, position in enumerate([0, 1, 2, 3, 2, 1]):
        note = chord[position] + 12
        place(harp(note), start + step * BEAT / 2 + .018, .055 if step == 0 else .033, -.45 if step % 2 else .45)
    for index, note in enumerate(chord[1:]):
        place(strings(note, BAR + 1.2, index * .7), start, .045, [-.65, .25, .6][index])
    place(strings(chord[0] - 12, BAR + .6), start, .045, -.1)
    if section in [1, 3]:
        place(flute(chord[-1] + 12, BAR), start + .05, .027, -.25)
    if bar % 8 == 6:
        for step in range(8):
            note = chord[step % 4] + (12 if step < 4 else 24)
            place(celesta(note, 1.8), start + step * BEAT / 3, .035, -.6 + step * .15)

# Sala estéreo: las colas finales vuelven al inicio para un bucle continuo.
impulse = np.zeros((N, 2))
for channel in range(2):
    length = int(3.7 * RATE)
    times = np.arange(length) / RATE
    noise = rng.normal(0, 1, length)
    noise = signal.sosfilt(signal.butter(2, 5800, fs=RATE, output="sos"), noise)
    tail = noise * np.exp(-times / .88) * (1 - np.exp(-times / .04))
    tail[:int(.025 * RATE)] = 0
    tail /= np.sqrt(np.sum(tail * tail))
    impulse[:length, channel] = tail * .19
    for delay, volume in [(0.063, .13), (.109, .1), (.173, .075), (.247, .055), (.391, .035)]:
        impulse[int((delay + channel * .009) * RATE), channel] += volume
wet = np.fft.irfft(np.fft.rfft(mix, axis=0) * np.fft.rfft(impulse, axis=0), n=N, axis=0)
result = mix + wet
result = signal.sosfilt(signal.butter(2, 10500, fs=RATE, output="sos"), np.vstack([result[-RATE:], result]), axis=0)[RATE:]
result = np.tanh(result * 1.2)
result *= .86 / max(np.max(np.abs(result)), .01)
output = ROOT / ".local" / "un-secreto-desde-irlanda.wav"
output.parent.mkdir(exist_ok=True)
wavfile.write(output, RATE, (result * 32767).astype(np.int16))
print(f"Composición original: {LENGTH:.0f} segundos, estéreo, 32 compases. WAV generado.")
