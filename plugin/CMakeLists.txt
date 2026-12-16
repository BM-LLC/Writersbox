cmake_minimum_required(VERSION 3.22)
project(WritersBoxPlugin VERSION 0.1.0)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_OSX_DEPLOYMENT_TARGET "11.0" CACHE STRING "")
if(APPLE AND NOT CMAKE_OSX_ARCHITECTURES)
  set(CMAKE_OSX_ARCHITECTURES "arm64;x86_64" CACHE STRING "" FORCE)
endif()

# JUCE: set -DJUCE_DIR=/path/to/JUCE, or let CMake download JUCE 8
set(JUCE_DIR "" CACHE PATH "Path to a JUCE 8 checkout")
if(JUCE_DIR)
  add_subdirectory(${JUCE_DIR} juce)
else()
  include(FetchContent)
  FetchContent_Declare(JUCE GIT_REPOSITORY https://github.com/juce-framework/JUCE.git GIT_TAG 8.0.12 GIT_SHALLOW TRUE)
  FetchContent_MakeAvailable(JUCE)
endif()

set(WB_FORMATS AU VST3 Standalone)
if(NOT APPLE)
  set(WB_FORMATS VST3 Standalone)
endif()

juce_add_plugin(WritersBox
  COMPANY_NAME "Barrington Music"
  BUNDLE_ID "com.barringtonmusic.writersbox"
  PLUGIN_MANUFACTURER_CODE Bmus
  PLUGIN_CODE Wbx1
  FORMATS ${WB_FORMATS}
  PRODUCT_NAME "WritersBox"
  IS_SYNTH TRUE
  NEEDS_MIDI_INPUT TRUE
  NEEDS_MIDI_OUTPUT TRUE
  IS_MIDI_EFFECT FALSE
  EDITOR_WANTS_KEYBOARD_FOCUS TRUE
  NEEDS_WEB_BROWSER TRUE
  COPY_PLUGIN_AFTER_BUILD TRUE
  AU_MAIN_TYPE kAudioUnitType_MusicDevice
  VST3_CATEGORIES Instrument Generator)

file(GLOB WB_WEB ${CMAKE_CURRENT_SOURCE_DIR}/web/*.html ${CMAKE_CURRENT_SOURCE_DIR}/web/*.webp ${CMAKE_CURRENT_SOURCE_DIR}/web/bricks/*.js)
juce_add_binary_data(WritersBoxWeb SOURCES ${WB_WEB})

target_sources(WritersBox PRIVATE Source/PluginProcessor.cpp Source/PluginEditor.cpp Source/Synth.cpp)
target_compile_definitions(WritersBox PUBLIC
  JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0
  JUCE_DISPLAY_SPLASH_SCREEN=0)
if(WIN32)
  target_compile_definitions(WritersBox PUBLIC JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1)
endif()
target_link_libraries(WritersBox PRIVATE WritersBoxWeb juce::juce_audio_utils juce::juce_gui_extra
  PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_lto_flags juce::juce_recommended_warning_flags)

# headless test (here and on CI): loads a song, runs the engine like a DAW would, checks MIDI and sound
if(WB_BUILD_TESTS)
  juce_add_console_app(EngineTest PRODUCT_NAME "EngineTest")
  target_sources(EngineTest PRIVATE Test/EngineTest.cpp Source/Synth.cpp)
  target_include_directories(EngineTest PRIVATE Source)
  target_compile_definitions(EngineTest PRIVATE JUCE_USE_CURL=0 JUCE_WEB_BROWSER=0)
  target_link_libraries(EngineTest PRIVATE juce::juce_audio_basics juce::juce_core juce::juce_recommended_config_flags)

  juce_add_console_app(HostTest PRODUCT_NAME "HostTest")
  target_sources(HostTest PRIVATE Test/HostTest.cpp)
  target_compile_definitions(HostTest PRIVATE JUCE_USE_CURL=0 JUCE_WEB_BROWSER=0 JUCE_PLUGINHOST_VST3=1)
  target_link_libraries(HostTest PRIVATE juce::juce_audio_processors juce::juce_recommended_config_flags)
endif()
