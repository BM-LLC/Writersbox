// WritersBox preview synth: small built-in drums, bass and keys, so the plugin makes sound
// on its own. The dragged MIDI is what goes on the real tracks.
#pragma once
#include <juce_audio_basics/juce_audio_basics.h>
#include <array>

namespace wb
{
enum Part : int { drums = 0, bass = 1, keys = 2 };

class Synth
{
public:
    void prepare (double sampleRate);
    // lengthSamples: how long the note is held (drums ignore it)
    void noteOn (int part, int pitch, float velocity, int lengthSamples, int delaySamples);
    void allOff (bool quick);
    void render (float* out, int numSamples);   // adds mono output
    int activeVoices() const;

private:
    struct Voice
    {
        bool on = false;
        int part = 0, pitch = 0, delay = 0, hold = 0;
        float vel = 0, env = 0, phase = 0, phase2 = 0, freq = 0, freq2 = 0, lp = 0, hp = 0, t = 0;
        bool released = false;
        uint32_t age = 0;
    };
    float renderVoice (Voice& v);
    float noise() { seed = seed * 1664525u + 1013904223u; return (float) (int32_t) seed * (1.0f / 2147483648.0f); }

    std::array<Voice, 48> voices;
    double sr = 48000.0;
    float dt = 1.0f / 48000.0f;
    uint32_t seed = 22222, counter = 0;
};
} // namespace wb
