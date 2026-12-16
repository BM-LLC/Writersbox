#include "Synth.h"
#include <cmath>

namespace wb
{
static constexpr float twoPi = 6.28318530718f;
static float mtof (float p) { return 440.0f * std::pow (2.0f, (p - 69.0f) / 12.0f); }

void Synth::prepare (double sampleRate)
{
    sr = sampleRate > 0 ? sampleRate : 48000.0;
    dt = (float) (1.0 / sr);
    allOff (false);
}

void Synth::noteOn (int part, int pitch, float velocity, int lengthSamples, int delaySamples)
{
    // take a free voice, or the oldest one
    Voice* pick = nullptr;
    for (auto& v : voices)
        if (! v.on) { pick = &v; break; }
    if (pick == nullptr)
    {
        pick = &voices[0];
        for (auto& v : voices)
            if (v.age < pick->age) pick = &v;
    }
    // a new closed or open hat cuts the open hat
    if (part == drums && (pitch == 42 || pitch == 46))
        for (auto& v : voices)
            if (v.on && v.part == drums && v.pitch == 46) v.released = true;

    Voice v;
    v.on = true; v.part = part; v.pitch = pitch; v.vel = juce::jlimit (0.0f, 1.0f, velocity);
    v.delay = juce::jmax (0, delaySamples); v.hold = juce::jmax (1, lengthSamples);
    v.age = ++counter;
    v.env = 1.0f;
    if (part == drums)
    {
        switch (pitch)
        {
            case 36: v.freq = 150.0f; v.freq2 = 46.0f; break;
            case 38: v.freq = 190.0f; break;
            case 50: v.freq = 300.0f; v.freq2 = 200.0f; break;
            case 47: v.freq = 225.0f; v.freq2 = 150.0f; break;
            case 43: v.freq = 165.0f; v.freq2 = 110.0f; break;
            default: v.freq = 0; break;
        }
    }
    else
    {
        v.freq = mtof ((float) pitch);
        v.env = 0.0f;
    }
    *pick = v;
}

void Synth::allOff (bool quick)
{
    for (auto& v : voices)
    {
        if (quick) v.released = true;
        else v.on = false;
    }
}

int Synth::activeVoices() const
{
    int n = 0;
    for (auto& v : voices) n += v.on ? 1 : 0;
    return n;
}

float Synth::renderVoice (Voice& v)
{
    const float t = v.t;
    v.t += dt;
    float s = 0.0f;
    auto decay = [&] (float seconds) { return std::exp (-t / seconds); };

    if (v.part == drums)
    {
        const float n = noise();
        switch (v.pitch)
        {
            case 36: // kick: falling sine and a click
            {
                const float f = v.freq2 + (v.freq - v.freq2) * std::exp (-t / 0.03f);
                v.phase += f * dt; if (v.phase > 1) v.phase -= 1;
                s = std::sin (twoPi * v.phase) * decay (0.32f) * 1.1f + n * 0.25f * decay (0.004f);
                if (t > 1.2f) v.on = false;
                break;
            }
            case 38: // snare: tone and noise
            {
                v.phase += v.freq * dt; if (v.phase > 1) v.phase -= 1;
                v.hp = n - v.lp; v.lp += 0.35f * (n - v.lp);
                s = std::sin (twoPi * v.phase) * 0.45f * decay (0.07f) + v.hp * 0.8f * decay (0.16f);
                if (t > 0.8f) v.on = false;
                break;
            }
            case 42: case 46: case 49: case 51: // hats and cymbals: bright noise
            {
                v.lp += 0.6f * (n - v.lp);
                const float hpS = n - v.lp;
                const float len = v.pitch == 42 ? 0.045f : v.pitch == 46 ? 0.28f : v.pitch == 49 ? 1.1f : 0.55f;
                const float lvl = v.pitch == 42 ? 0.45f : v.pitch == 51 ? 0.3f : 0.42f;
                float bell = 0.0f;
                if (v.pitch == 51) { v.phase += 3150.0f * dt; if (v.phase > 1) v.phase -= 1; bell = (v.phase < 0.5f ? 0.12f : -0.12f) * decay (0.4f); }
                s = hpS * lvl * decay (len) + bell;
                if (v.released) v.env *= 0.995f;
                s *= v.env;
                if (t > len * 7.0f || v.env < 0.001f) v.on = false;
                break;
            }
            default: // toms
            {
                const float f = v.freq2 + (v.freq - v.freq2) * std::exp (-t / 0.05f);
                v.phase += f * dt; if (v.phase > 1) v.phase -= 1;
                s = std::sin (twoPi * v.phase) * 0.8f * decay (0.25f) + n * 0.08f * decay (0.02f);
                if (t > 1.5f) v.on = false;
                break;
            }
        }
        return s * (0.25f + 0.75f * v.vel);
    }

    // bass and keys: attack, hold for the note's length, then release
    if (v.hold > 0) { if (--v.hold == 0) v.released = true; }
    const float attack = v.part == bass ? 0.004f : 0.003f;
    if (v.released) v.env *= std::exp (-dt / (v.part == bass ? 0.05f : 0.18f));
    else if (t < attack) v.env = t / attack;
    else v.env = v.part == bass ? 0.75f + 0.25f * decay (0.25f) : std::exp (-(t - attack) / 1.6f);
    if (v.released && v.env < 0.0005f) { v.on = false; return 0.0f; }

    v.phase += v.freq * dt; if (v.phase > 1) v.phase -= 1;
    if (v.part == bass)
    {
        const float saw = 2.0f * v.phase - 1.0f;
        const float cutoff = 220.0f + 1400.0f * std::exp (-t / 0.12f) * v.vel;
        const float a = 1.0f - std::exp (-twoPi * cutoff * dt);
        v.lp += a * (saw - v.lp);
        v.hp += a * (v.lp - v.hp);   // two poles
        s = (v.hp * 0.9f + std::sin (twoPi * v.phase) * 0.5f) * 0.6f;
    }
    else
    {
        v.phase2 += v.freq * 2.0f * dt; if (v.phase2 > 1) v.phase2 -= 1;
        s = (std::sin (twoPi * v.phase) + 0.28f * std::sin (twoPi * v.phase2) * std::exp (-t / 0.4f)) * 0.22f;
    }
    return s * v.env * (0.3f + 0.7f * v.vel);
}

void Synth::render (float* out, int numSamples)
{
    for (auto& v : voices)
    {
        if (! v.on) continue;
        for (int i = 0; i < numSamples && v.on; ++i)
        {
            if (v.delay > 0) { --v.delay; continue; }
            out[i] += renderVoice (v);
        }
    }
}
} // namespace wb
