#include "PluginProcessor.h"
#include "PluginEditor.h"

WritersBoxProcessor::WritersBoxProcessor()
    : AudioProcessor (BusesProperties().withOutput ("Output", juce::AudioChannelSet::stereo(), true))
{
}

bool WritersBoxProcessor::isBusesLayoutSupported (const BusesLayout& layouts) const
{
    const auto out = layouts.getMainOutputChannelSet();
    return out == juce::AudioChannelSet::mono() || out == juce::AudioChannelSet::stereo();
}

void WritersBoxProcessor::prepareToPlay (double sampleRate, int samplesPerBlock)
{
    engine.prepare (sampleRate);
    monoSize = juce::jmax (samplesPerBlock, 4096);
    mono.allocate ((size_t) monoSize, true);
}

void WritersBoxProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi)
{
    juce::ScopedNoDenormals noDenormals;
    const int n = buffer.getNumSamples();
    buffer.clear();
    midi.clear();   // WritersBox writes its own notes

    wb::Engine::Transport tr;
    if (auto* ph = getPlayHead())
        if (auto pos = ph->getPosition())
        {
            tr.hostPlaying = pos->getIsPlaying();
            if (auto b = pos->getBpm()) tr.bpm = *b;
            if (auto q = pos->getPpqPosition()) { tr.hasHostPpq = true; tr.hostPpq = *q; }
        }
    hostBpm = tr.bpm;
    hostPlaying = tr.hostPlaying;
    hostPpq = tr.hostPpq;

    if (n > monoSize) { monoSize = n; mono.allocate ((size_t) n, true); }
    juce::FloatVectorOperations::clear (mono.get(), n);
    nowQ = engine.process (mono.get(), n, midi, tr, preview.load(), sound.load());

    for (int i = 0; i < n; ++i) mono[i] = std::tanh (mono[i] * 0.4f);
    for (int ch = 0; ch < buffer.getNumChannels(); ++ch)
        buffer.copyFrom (ch, 0, mono.get(), n);
}

void WritersBoxProcessor::setSong (const juce::String& song, const juce::String& events)
{
    {
        const juce::ScopedLock sl (stateLock);
        songJson = song;
        eventsJson = events;
    }
    engine.setSong (wb::Song::fromJson (juce::JSON::parse (events)));
}

juce::String WritersBoxProcessor::getSongJson() const
{
    const juce::ScopedLock sl (stateLock);
    return songJson;
}

juce::String WritersBoxProcessor::hostName() const
{
    return juce::PluginHostType().getHostDescription();
}

// The song is saved inside the DAW project
void WritersBoxProcessor::getStateInformation (juce::MemoryBlock& dest)
{
    juce::ValueTree t ("WritersBox");
    {
        const juce::ScopedLock sl (stateLock);
        t.setProperty ("v", 1, nullptr);
        t.setProperty ("song", songJson, nullptr);
        t.setProperty ("events", eventsJson, nullptr);
    }
    t.setProperty ("sound", sound.load(), nullptr);
    juce::MemoryOutputStream out (dest, false);
    t.writeToStream (out);
}

void WritersBoxProcessor::setStateInformation (const void* data, int size)
{
    auto t = juce::ValueTree::readFromData (data, (size_t) size);
    if (! t.hasType ("WritersBox")) return;
    sound = (bool) t.getProperty ("sound", true);
    setSong (t.getProperty ("song").toString(), t.getProperty ("events").toString());
}

juce::AudioProcessorEditor* WritersBoxProcessor::createEditor()
{
    return new WritersBoxEditor (*this);
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter()
{
    return new WritersBoxProcessor();
}
