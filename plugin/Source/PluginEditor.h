#pragma once
#include <juce_gui_extra/juce_gui_extra.h>
#include "PluginProcessor.h"

class WritersBoxEditor final : public juce::AudioProcessorEditor, private juce::Timer
{
public:
    explicit WritersBoxEditor (WritersBoxProcessor&);
    ~WritersBoxEditor() override;
    void resized() override;
    void paint (juce::Graphics& g) override { g.fillAll (juce::Colour (0xff120c22)); }

private:
    void timerCallback() override;
    juce::WebBrowserComponent::Options makeOptions();
    static std::optional<juce::WebBrowserComponent::Resource> getResource (const juce::String& url);
    juce::var dragMidi (const juce::String& name, const juce::String& b64);
    juce::File saveMidi (const juce::String& name, const juce::String& b64, bool reveal);

    WritersBoxProcessor& proc;
    std::unique_ptr<juce::WebBrowserComponent> web;
    juce::String host;
    bool lastPlaying = false;
    double lastBpm = -1, lastQ = -2;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (WritersBoxEditor)
};
