// Loads the built WritersBox.vst3 like a DAW would and checks it.
// Usage: HostTest path/to/WritersBox.vst3 events.json
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_events/juce_events.h>
#include <cstdio>

static int fails = 0;
static void ok (bool c, const juce::String& m) { std::printf ("%s %s\n", c ? "ok  " : "FAIL", m.toRawUTF8()); if (! c) ++fails; }

struct Head : juce::AudioPlayHead
{
    double ppq = 0, bpm = 120; bool playing = true;
    juce::Optional<PositionInfo> getPosition() const override
    {
        PositionInfo p; p.setIsPlaying (playing); p.setBpm (bpm); p.setPpqPosition (ppq);
        p.setTimeSignature (TimeSignature { 4, 4 }); return p;
    }
};

int main (int argc, char** argv)
{
    juce::ScopedJuceInitialiser_GUI gui;
    if (argc < 3) { std::printf ("usage: HostTest plugin.vst3 events.json\n"); return 2; }
    juce::VST3PluginFormat fmt;
    juce::OwnedArray<juce::PluginDescription> descs;
    fmt.findAllTypesForFile (descs, argv[1]);
    ok (descs.size() == 1, "found the plugin");
    if (descs.isEmpty()) return 1;
    auto* d = descs[0];
    ok (d->name == "WritersBox" && d->isInstrument, "name " + d->name + ", instrument " + juce::String ((int) d->isInstrument) + ", maker " + d->manufacturerName);

    juce::String err;
    auto plug = fmt.createInstanceFromDescription (*d, 48000, 512, err);
    ok (plug != nullptr, "loads " + err);
    if (! plug) return 1;
    ok (plug->getTotalNumOutputChannels() == 2, "stereo out");
    ok (plug->hasEditor(), "has a window");

    // give it a song the way the window does: through saved state
    const auto events = juce::File (argv[2]).loadFileAsString();
    juce::ValueTree t ("WritersBox");
    t.setProperty ("v", 1, nullptr);
    t.setProperty ("song", "{\"v\":1,\"title\":\"Test song\"}", nullptr);
    t.setProperty ("events", events, nullptr);
    t.setProperty ("sound", true, nullptr);
    juce::MemoryBlock mb; { juce::MemoryOutputStream o (mb, false); t.writeToStream (o); }
    // a VST3 host keeps the plugin's own bytes inside its wrapper
    juce::XmlElement wrap ("VST3PluginState");
    wrap.createNewChildElement ("IComponent")->addTextElement (mb.toBase64Encoding());
    juce::MemoryBlock wrapped; juce::AudioProcessor::copyXmlToBinary (wrap, wrapped);
    plug->setStateInformation (wrapped.getData(), (int) wrapped.getSize());

    Head head; plug->setPlayHead (&head);
    plug->prepareToPlay (48000, 512);
    juce::AudioBuffer<float> buf (2, 512);
    int ons = 0, drumOns = 0; double peak = 0;
    for (int b = 0; b < 400; ++b)
    {
        juce::MidiBuffer m;
        head.ppq = b * 512 * (120.0 / 60.0 / 48000.0);
        plug->processBlock (buf, m);
        for (auto ev : m) { auto msg = ev.getMessage(); if (msg.isNoteOn()) { ++ons; if (msg.getChannel() == 10) ++drumOns; } }
        peak = std::max (peak, (double) buf.getMagnitude (0, 512));
    }
    ok (ons > 50 && drumOns > 20, "plays in time with the DAW: " + juce::String (ons) + " notes out (" + juce::String (drumOns) + " drums)");
    ok (peak > 0.05 && peak <= 1.0, "sound level ok, peak " + juce::String (peak, 3));

    head.playing = false; int quiet = 0;
    for (int b = 0; b < 10; ++b) { juce::MidiBuffer m; plug->processBlock (buf, m); for (auto ev : m) quiet += ev.getMessage().isNoteOn(); }
    ok (quiet == 0, "DAW stopped: no new notes");

    juce::MemoryBlock saved; plug->getStateInformation (saved);
    juce::MemoryBlock inner;
    if (auto x = juce::AudioProcessor::getXmlFromBinary (saved.getData(), (int) saved.getSize()))
        if (auto* c = x->getChildByName ("IComponent")) inner.fromBase64Encoding (c->getAllSubText());
    auto back = juce::ValueTree::readFromData (inner.getData(), inner.getSize());
    ok (back.getProperty ("song").toString().contains ("Test song") && back.getProperty ("events").toString().length() == events.length(),
        "song saves with the project (" + juce::String ((int) saved.getSize()) + " bytes)");

    plug->releaseResources();
    plug.reset();
    std::printf (fails ? "FAILS %d\n" : "ALL PASS\n", fails);
    return fails ? 1 : 0;
}
