// Runs the WritersBox engine without a DAW. Usage: EngineTest events.json
#include <juce_core/juce_core.h>
#include "Engine.h"
#include <cstdio>

static int fails = 0;
static void ok (bool c, const juce::String& m) { std::printf ("%s %s\n", c ? "ok  " : "FAIL", m.toRawUTF8()); if (! c) ++fails; }

int main (int argc, char** argv)
{
    if (argc < 2) { std::printf ("usage: EngineTest events.json\n"); return 2; }
    auto j = juce::JSON::parse (juce::File (argv[1]));
    auto song = wb::Song::fromJson (j);
    if (song->notes.empty()) { std::printf ("FAIL no notes in %s\n", argv[1]); return 1; }
    ok (song->notes.size() > 100, "loaded " + juce::String ((int) song->notes.size()) + " notes, len " + juce::String (song->len));

    const double sr = 48000; const int block = 512;
    wb::Engine e; e.prepare (sr); e.setSong (song);
    std::vector<float> buf (block);

    // 1) DAW plays from bar 1 at 120 bpm for one full song: every note once
    const double bpm = 120, qps = bpm / 60 / sr;
    const double songQ = (double) song->len / song->ppq;
    const int blocks = (int) std::ceil (songQ / (qps * block));
    int ons = 0, offs = 0; double peak = 0; int firstOn = -1;
    std::map<int,int> perCh;
    for (int b = 0; b < blocks; ++b)
    {
        juce::MidiBuffer m; std::fill (buf.begin(), buf.end(), 0.0f);
        wb::Engine::Transport t; t.hostPlaying = true; t.hasHostPpq = true; t.hostPpq = b * block * qps; t.bpm = bpm;
        e.process (buf.data(), block, m, t, false, true);
        for (auto ev : m) { auto msg = ev.getMessage(); if (msg.isNoteOn()) { ++ons; ++perCh[msg.getChannel()]; if (firstOn < 0) firstOn = b * block + ev.samplePosition; } if (msg.isNoteOff()) ++offs; }
        for (float s : buf) peak = std::max (peak, (double) std::abs (s));
    }
    // the loop may start the next pass in the last block
    ok (ons >= (int) song->notes.size() && ons <= (int) song->notes.size() + 20, "one pass plays every note: " + juce::String (ons) + " of " + juce::String ((int) song->notes.size()));
    ok (perCh[10] > 0 && perCh[2] > 0 && perCh[1] > 0, "drums ch10 " + juce::String (perCh[10]) + ", bass ch2 " + juce::String (perCh[2]) + ", keys ch1 " + juce::String (perCh[1]));
    ok (firstOn == 0, "first note right at bar 1");
    ok (peak > 0.05 && peak < 4.0, "makes sound, peak " + juce::String (peak, 3));
    ok (offs >= ons - 40, "note offs " + juce::String (offs));

    // 2) timing: a note at tick T lands at sample T/ppq/qps
    {
        wb::Engine e2; e2.prepare (sr); e2.setSong (song);
        auto target = song->notes[song->notes.size() / 2];
        const double q = target.t / song->ppq; const double startQ = q - 0.003;
        juce::MidiBuffer m; std::fill (buf.begin(), buf.end(), 0.0f);
        wb::Engine::Transport t; t.hostPlaying = true; t.hasHostPpq = true; t.hostPpq = startQ; t.bpm = bpm;
        e2.process (buf.data(), block, m, t, false, false);
        int pos = -1; for (auto ev : m) if (ev.getMessage().isNoteOn() && ev.getMessage().getNoteNumber() == target.p) { pos = ev.samplePosition; break; }
        const int want = (int) (0.003 / qps);
        ok (std::abs (pos - want) <= 1, "sample-accurate: at " + juce::String (pos) + ", want " + juce::String (want));
    }
    // 3) stopped DAW, preview off: silent. Preview on: plays from bar 1.
    {
        wb::Engine e3; e3.prepare (sr); e3.setSong (song);
        juce::MidiBuffer m; std::fill (buf.begin(), buf.end(), 0.0f);
        wb::Engine::Transport t;
        e3.process (buf.data(), block, m, t, false, true);
        ok (m.getNumEvents() == 0, "DAW stopped: no notes");
        int n = 0; double pk = 0;
        for (int b = 0; b < 200; ++b) { juce::MidiBuffer m2; std::fill (buf.begin(), buf.end(), 0.0f); e3.process (buf.data(), block, m2, t, true, true); for (auto ev : m2) n += ev.getMessage().isNoteOn(); for (float s : buf) pk = std::max (pk, (double) std::abs (s)); }
        ok (n > 20 && pk > 0.05, "preview plays on its own: " + juce::String (n) + " notes");
        juce::MidiBuffer m3; e3.process (buf.data(), block, m3, t, false, true);
        bool allOff = false; for (auto ev : m3) allOff |= ev.getMessage().isAllNotesOff();
        ok (allOff, "stopping sends all notes off");
        // sound off: MIDI only
        wb::Engine e4; e4.prepare (sr); e4.setSong (song); double pk4 = 0; int n4 = 0;
        for (int b = 0; b < 100; ++b) { juce::MidiBuffer m4; std::fill (buf.begin(), buf.end(), 0.0f); e4.process (buf.data(), block, m4, t, true, false); for (auto ev : m4) n4 += ev.getMessage().isNoteOn(); for (float s : buf) pk4 = std::max (pk4, (double) std::abs (s)); }
        ok (n4 > 10 && pk4 == 0.0, "Sound off: MIDI still out, no audio");
    }
    // 4) DAW jumps backwards: silence the ringing notes
    {
        wb::Engine e5; e5.prepare (sr); e5.setSong (song);
        wb::Engine::Transport t; t.hostPlaying = true; t.hasHostPpq = true; t.bpm = bpm; t.hostPpq = 8;
        juce::MidiBuffer m; e5.process (buf.data(), block, m, t, false, true);
        t.hostPpq = 2; juce::MidiBuffer m2; e5.process (buf.data(), block, m2, t, false, true);
        bool allOff = false; for (auto ev : m2) allOff |= ev.getMessage().isAllNotesOff();
        ok (allOff, "jump in the DAW clears stuck notes");
    }
    // 5) chord preview
    {
        wb::Engine e6; e6.prepare (sr); e6.setSong (song); e6.previewNotes ({ 48, 60, 64, 67 });
        juce::MidiBuffer m; std::fill (buf.begin(), buf.end(), 0.0f); wb::Engine::Transport t;
        e6.process (buf.data(), block, m, t, false, true);
        ok (e6.voices() == 4, "chord preview: 4 voices");
    }
    std::printf (fails ? "FAILS %d\n" : "ALL PASS\n", fails);
    return fails ? 1 : 0;
}
