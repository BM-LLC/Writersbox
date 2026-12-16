// WritersBox engine: plays the song the window built, in time with the DAW.
// The window (JavaScript bricks) makes the notes; this only schedules them.
#pragma once
#include <juce_audio_basics/juce_audio_basics.h>
#include "Synth.h"
#include <vector>
#include <memory>
#include <mutex>
#include <algorithm>

namespace wb
{
struct Note { juce::int64 t = 0; int d = 0; int p = 0; int v = 0; int part = 0; };

struct Song
{
    double ppq = 480.0;      // ticks per quarter note
    juce::int64 len = 0;     // song length in ticks (it loops)
    double bpm = 100.0;
    std::vector<Note> notes; // sorted by t

    // events JSON from the window: {ppq,len,bpm,parts:{drums:[{t,d,p,v}],bass:[...],keys:[...]}}
    static std::shared_ptr<Song> fromJson (const juce::var& j)
    {
        auto s = std::make_shared<Song>();
        if (! j.isObject()) return s;
        s->ppq = (double) j.getProperty ("ppq", 480);
        s->len = (juce::int64) (double) j.getProperty ("len", 0);
        s->bpm = (double) j.getProperty ("bpm", 100);
        if (s->ppq <= 0) s->ppq = 480;
        const char* names[] = { "drums", "bass", "keys" };
        auto parts = j.getProperty ("parts", {});
        for (int part = 0; part < 3; ++part)
            if (auto* arr = parts.getProperty (names[part], {}).getArray())
                for (auto& n : *arr)
                {
                    Note e;
                    e.t = (juce::int64) (double) n.getProperty ("t", 0);
                    e.d = (int) n.getProperty ("d", 120);
                    e.p = juce::jlimit (0, 127, (int) n.getProperty ("p", 60));
                    e.v = juce::jlimit (1, 127, (int) n.getProperty ("v", 90));
                    e.part = part;
                    if (e.t >= 0 && (s->len <= 0 || e.t < s->len)) s->notes.push_back (e);
                }
        std::stable_sort (s->notes.begin(), s->notes.end(), [] (const Note& a, const Note& b) { return a.t < b.t; });
        if (s->len <= 0 && ! s->notes.empty()) s->len = s->notes.back().t + (juce::int64) s->ppq;
        return s;
    }
};

class Engine
{
public:
    static constexpr int channelFor (int part) { return part == drums ? 10 : part == bass ? 2 : 1; }

    void prepare (double sampleRate)
    {
        sr = sampleRate > 0 ? sampleRate : 48000.0;
        synth.prepare (sr);
        offs.clear();
        wasRunning = false;
    }

    // message thread
    void setSong (std::shared_ptr<const Song> s)
    {
        std::lock_guard<std::mutex> g (songLock);
        pending = std::move (s);
    }

    void previewNotes (const std::vector<int>& pitches)
    {
        std::lock_guard<std::mutex> g (songLock);
        chordQueue = pitches;
        chordWaiting = true;
    }

    struct Transport
    {
        bool hostPlaying = false;
        bool hasHostPpq = false;
        double hostPpq = 0;   // quarter notes from the start of the DAW timeline
        double bpm = 0;       // DAW tempo, 0 if unknown
    };

    // audio thread. out: mono buffer to add to. Returns the position (quarters) now playing, or -1.
    double process (float* out, int numSamples, juce::MidiBuffer& midi, const Transport& tr, bool preview, bool sound)
    {
        pullPending();

        const Song* s = song.get();
        const double bpm = tr.bpm > 0 ? tr.bpm : (s ? s->bpm : 100.0);
        const double qPerSample = bpm / 60.0 / sr;

        bool running = false;
        double startQ = 0;
        if (tr.hostPlaying && tr.hasHostPpq) { running = true; startQ = tr.hostPpq; }
        else if (preview) { running = true; startQ = previewQ; }

        // a jump, a stop or a restart silences what was ringing
        if (! running || (wasRunning && std::abs (startQ - expectedQ) > 0.05))
        {
            if (wasRunning) stopAll (midi);
        }
        if (running && ! wasRunning && ! (tr.hostPlaying && tr.hasHostPpq)) startQ = previewQ = 0;

        double nowQ = -1;
        if (running && s != nullptr && s->len > 0 && ! s->notes.empty())
        {
            const double ticksPerQ = s->ppq;
            const double t0 = startQ * ticksPerQ;
            const double t1 = (startQ + numSamples * qPerSample) * ticksPerQ;
            const double samplesPerTick = 1.0 / (qPerSample * ticksPerQ);
            if (t1 > 0)
            {
                const auto len = (double) s->len;
                double base = std::floor (std::max (0.0, t0) / len) * len;
                for (; base < t1; base += len)
                {
                    const double lo = std::max (t0, base) - base, hi = std::min (t1, base + len) - base;
                    auto it = std::lower_bound (s->notes.begin(), s->notes.end(), (juce::int64) std::ceil (lo),
                                                [] (const Note& n, juce::int64 t) { return n.t < t; });
                    for (; it != s->notes.end() && (double) it->t < hi; ++it)
                    {
                        const int offset = juce::jlimit (0, numSamples - 1, (int) ((base + (double) it->t - t0) * samplesPerTick));
                        const int lenSamples = juce::jmax (1, (int) (it->d * samplesPerTick * 0.95));
                        const int ch = channelFor (it->part);
                        midi.addEvent (juce::MidiMessage::noteOn (ch, it->p, (juce::uint8) it->v), offset);
                        offs.push_back ({ offset + lenSamples, ch, it->p });
                        if (sound) synth.noteOn (it->part, it->p, (float) it->v / 127.0f, lenSamples, offset);
                        ++notesPlayed;
                    }
                }
                nowQ = std::fmod (std::max (0.0, startQ), len / ticksPerQ);
            }
        }

        if (chordReady && sound)
        {
            for (int p : chord) synth.noteOn (keys, p, 0.7f, (int) (sr * 1.0), 0);
            chordReady = false;
        }
        chordReady = false;

        expectedQ = startQ + numSamples * qPerSample;
        if (running && ! (tr.hostPlaying && tr.hasHostPpq)) previewQ = expectedQ;
        wasRunning = running;

        flushOffs (midi, numSamples);
        synth.render (out, numSamples);
        return nowQ;
    }

    int voices() const { return synth.activeVoices(); }
    juce::int64 notesPlayed = 0;

private:
    struct Off { int at; int ch; int p; };

    void pullPending()
    {
        std::unique_lock<std::mutex> g (songLock, std::try_to_lock);
        if (! g.owns_lock()) return;
        if (pending) { song = std::move (pending); pending.reset(); }
        if (chordWaiting) { chord = chordQueue; chordReady = true; chordWaiting = false; }
    }

    void flushOffs (juce::MidiBuffer& midi, int numSamples)
    {
        for (size_t i = 0; i < offs.size();)
        {
            if (offs[i].at < numSamples)
            {
                midi.addEvent (juce::MidiMessage::noteOff (offs[i].ch, offs[i].p), juce::jmax (0, offs[i].at));
                offs[i] = offs.back(); offs.pop_back();
            }
            else { offs[i].at -= numSamples; ++i; }
        }
    }

    void stopAll (juce::MidiBuffer& midi)
    {
        for (auto& o : offs) midi.addEvent (juce::MidiMessage::noteOff (o.ch, o.p), 0);
        offs.clear();
        for (int ch : { 1, 2, 10 }) midi.addEvent (juce::MidiMessage::allNotesOff (ch), 0);
        synth.allOff (true);
    }

    Synth synth;
    double sr = 48000.0;
    std::shared_ptr<const Song> song, pending;
    std::mutex songLock;
    std::vector<Off> offs;
    std::vector<int> chord, chordQueue;
    bool chordWaiting = false, chordReady = false;
    bool wasRunning = false;
    double expectedQ = 0, previewQ = 0;
};
} // namespace wb
