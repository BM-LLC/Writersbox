#include "PluginEditor.h"
#include "BinaryData.h"

using WBC = juce::WebBrowserComponent;

static juce::String safeName (juce::String n)
{
    n = juce::File::createLegalFileName (n.trim());
    if (! n.endsWithIgnoreCase (".mid")) n << ".mid";
    return n;
}

WritersBoxEditor::WritersBoxEditor (WritersBoxProcessor& p)
    : AudioProcessorEditor (p), proc (p), host (p.hostName())
{
    web = std::make_unique<WBC> (makeOptions());
    addAndMakeVisible (*web);
    web->goToURL (WBC::getResourceProviderRoot());
    setResizable (true, true);
    setResizeLimits (420, 520, 1600, 1400);
    setSize (720, 760);
    startTimerHz (20);
}

WritersBoxEditor::~WritersBoxEditor() { stopTimer(); }

void WritersBoxEditor::resized() { if (web) web->setBounds (getLocalBounds()); }

WBC::Options WritersBoxEditor::makeOptions()
{
    auto opts = WBC::Options{}
       #if JUCE_WINDOWS
        .withBackend (WBC::Options::Backend::webview2)
        .withWinWebView2Options (WBC::Options::WinWebView2{}
                                     .withUserDataFolder (juce::File::getSpecialLocation (juce::File::tempDirectory).getChildFile ("WritersBox")))
       #endif
        .withNativeIntegrationEnabled()
        .withKeepPageLoadedWhenBrowserIsHidden()
        .withResourceProvider ([] (const juce::String& url) { return getResource (url); })
        .withNativeFunction ("setSong", [this] (const juce::Array<juce::var>& a, WBC::NativeFunctionCompletion done)
        {
            if (a.size() >= 2) proc.setSong (a[0].toString(), a[1].toString());
            done (true);
        })
        .withNativeFunction ("getSong", [this] (const juce::Array<juce::var>&, WBC::NativeFunctionCompletion done)
        {
            done (proc.getSongJson());
        })
        .withNativeFunction ("preview", [this] (const juce::Array<juce::var>& a, WBC::NativeFunctionCompletion done)
        {
            proc.preview = a.size() > 0 && (bool) a[0];
            done (proc.preview.load());
        })
        .withNativeFunction ("setSound", [this] (const juce::Array<juce::var>& a, WBC::NativeFunctionCompletion done)
        {
            proc.sound = a.size() > 0 && (bool) a[0];
            done (proc.sound.load());
        })
        .withNativeFunction ("previewNotes", [this] (const juce::Array<juce::var>& a, WBC::NativeFunctionCompletion done)
        {
            std::vector<int> notes;
            if (a.size() > 0)
                if (auto* arr = a[0].getArray())
                    for (auto& v : *arr) notes.push_back (juce::jlimit (0, 127, (int) v));
            proc.previewNotes (notes);
            done (true);
        })
        .withNativeFunction ("dragMidi", [this] (const juce::Array<juce::var>& a, WBC::NativeFunctionCompletion done)
        {
            done (a.size() >= 2 ? dragMidi (a[0].toString(), a[1].toString()) : juce::var ("error"));
        })
        .withNativeFunction ("saveMidi", [this] (const juce::Array<juce::var>& a, WBC::NativeFunctionCompletion done)
        {
            auto f = a.size() >= 2 ? saveMidi (a[0].toString(), a[1].toString(), true) : juce::File();
            done (f.existsAsFile() ? juce::var (f.getFullPathName()) : juce::var());
        })
        .withNativeFunction ("ready", [this] (const juce::Array<juce::var>&, WBC::NativeFunctionCompletion done)
        {
            lastBpm = -1; lastQ = -2;   // send the DAW state again
            done (true);
        });
    return opts;
}

std::optional<WBC::Resource> WritersBoxEditor::getResource (const juce::String& url)
{
    auto path = url.upToFirstOccurrenceOf ("?", false, false);
    auto file = path == "/" || path.isEmpty() ? juce::String ("index.html") : path.fromLastOccurrenceOf ("/", false, false);
    for (int i = 0; i < BinaryData::namedResourceListSize; ++i)
    {
        if (file != BinaryData::originalFilenames[i]) continue;
        int size = 0;
        auto* data = BinaryData::getNamedResource (BinaryData::namedResourceList[i], size);
        if (data == nullptr) return std::nullopt;
        WBC::Resource r;
        r.data.resize ((size_t) size);
        std::memcpy (r.data.data(), data, (size_t) size);
        r.mimeType = file.endsWith (".html") ? "text/html; charset=utf-8"
                   : file.endsWith (".js")   ? "text/javascript; charset=utf-8"
                   : file.endsWith (".webp") ? "image/webp"
                   : "application/octet-stream";
        return r;
    }
    return std::nullopt;
}

juce::File WritersBoxEditor::saveMidi (const juce::String& name, const juce::String& b64, bool reveal)
{
    juce::MemoryOutputStream bytes;
    if (! juce::Base64::convertFromBase64 (bytes, b64) || bytes.getDataSize() < 14) return {};
    auto dir = juce::File::getSpecialLocation (juce::File::userMusicDirectory).getChildFile ("WritersBox");
    dir.createDirectory();
    auto f = dir.getChildFile (safeName (name));
    if (! f.replaceWithData (bytes.getData(), bytes.getDataSize())) return {};
    if (reveal) f.revealToUser();
    return f;
}

// Drag a MIDI file out of the window and onto a DAW track.
// If the system won't start a drag, the file is saved to Music/WritersBox instead.
juce::var WritersBoxEditor::dragMidi (const juce::String& name, const juce::String& b64)
{
    juce::MemoryOutputStream bytes;
    if (! juce::Base64::convertFromBase64 (bytes, b64) || bytes.getDataSize() < 14) return "error";
    auto dir = juce::File::getSpecialLocation (juce::File::tempDirectory).getChildFile ("WritersBox");
    dir.createDirectory();
    auto f = dir.getChildFile (safeName (name));
    if (! f.replaceWithData (bytes.getData(), bytes.getDataSize())) return "error";

    if (juce::ModifierKeys::getCurrentModifiersRealtime().isLeftButtonDown()
        && juce::DragAndDropContainer::performExternalDragDropOfFiles ({ f.getFullPathName() }, false, web.get()))
        return "ok";

    return saveMidi (name, b64, true).existsAsFile() ? juce::var ("saved") : juce::var ("error");
}

void WritersBoxEditor::timerCallback()
{
    const double bpm = proc.hostBpm.load(), q = proc.nowQ.load();
    const bool playing = proc.hostPlaying.load();
    if (std::abs (bpm - lastBpm) < 0.001 && playing == lastPlaying && std::abs (q - lastQ) < 0.02) return;
    lastBpm = bpm; lastPlaying = playing; lastQ = q;
    auto* o = new juce::DynamicObject();
    o->setProperty ("bpm", bpm);
    o->setProperty ("playing", playing || proc.preview.load());
    o->setProperty ("ppq", q);
    o->setProperty ("name", host);
    web->emitEventIfBrowserIsVisible ("host", juce::var (o));
}
