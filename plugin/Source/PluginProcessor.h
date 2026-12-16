#pragma once
#include <juce_audio_processors/juce_audio_processors.h>
#include "Engine.h"
#include <atomic>

class WritersBoxProcessor final : public juce::AudioProcessor
{
public:
    WritersBoxProcessor();

    void prepareToPlay (double sampleRate, int samplesPerBlock) override;
    void releaseResources() override {}
    bool isBusesLayoutSupported (const BusesLayout&) const override;
    using AudioProcessor::processBlock;
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override;

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }

    const juce::String getName() const override { return "WritersBox"; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return true; }
    bool isMidiEffect() const override { return false; }
    double getTailLengthSeconds() const override { return 1.0; }

    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}

    void getStateInformation (juce::MemoryBlock&) override;
    void setStateInformation (const void*, int) override;

    // from the window (message thread)
    void setSong (const juce::String& songJson, const juce::String& eventsJson);
    juce::String getSongJson() const;
    void previewNotes (const std::vector<int>& p) { engine.previewNotes (p); }

    std::atomic<bool> preview { false }, sound { true };
    // for the window: what the DAW is doing
    std::atomic<double> hostBpm { 0 }, nowQ { -1 }, hostPpq { 0 };
    std::atomic<bool> hostPlaying { false };
    juce::String hostName() const;

private:
    wb::Engine engine;
    juce::HeapBlock<float> mono;
    int monoSize = 0;
    mutable juce::CriticalSection stateLock;
    juce::String songJson, eventsJson;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (WritersBoxProcessor)
};
