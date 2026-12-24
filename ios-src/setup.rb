# After `npx cap add ios`: puts Breath's own code, names, permissions, icon and version into the fresh Xcode project. The ios/ folder is never edited or committed.
require 'xcodeproj'; require 'json'; require 'fileutils'
ver = JSON.parse(File.read('package.json'))['version']; build = File.read('android/app/build.gradle')[/versionCode\s*=?\s*(\d+)/, 1]
app = 'ios/App/App'; FileUtils.cp('ios-src/BreathPlugins.swift', app)
pr = Xcodeproj::Project.open('ios/App/App.xcodeproj'); t = pr.targets.find { |x| x.name == 'App' }
g = pr.main_group.find_subpath('App', false); f = g.new_file('BreathPlugins.swift'); t.add_file_references([f])
t.build_configurations.each { |c| s = c.build_settings; s['MARKETING_VERSION'] = ver; s['CURRENT_PROJECT_VERSION'] = build; s['IPHONEOS_DEPLOYMENT_TARGET'] = '15.0'; s['TARGETED_DEVICE_FAMILY'] = '1' }
pr.save
sb = "#{app}/Base.lproj/Main.storyboard"; x = File.read(sb); y = x.gsub('customClass="CAPBridgeViewController" customModule="Capacitor"', 'customClass="BreathViewController" customModule="App" customModuleProvider="target"'); raise 'storyboard' if x == y; File.write(sb, y)
pl = "#{app}/Info.plist"; p = Xcodeproj::Plist.read_from_path(pl)
p.merge!('CFBundleDisplayName' => 'Breath', 'UIBackgroundModes' => ['location'], 'ITSAppUsesNonExemptEncryption' => false,
  'NSMotionUsageDescription' => 'Breath counts your steps with the phone’s own sensor.', 'NSLocationWhenInUseUsageDescription' => 'Breath draws the route of your walk on the map, and shows the way. Routes stay on your phone until you share one.',
  'NSLocationAlwaysAndWhenInUseUsageDescription' => 'Breath keeps drawing a walk you started when the screen is off.', 'NSLocationTemporaryUsageDescriptionDictionary' => { 'Route' => 'The exact position is needed to draw your route and measure its length.' },
  'NSCameraUsageDescription' => 'To take a photo for your page, a post or a chat.', 'NSPhotoLibraryUsageDescription' => 'To choose photos for your page, a post or a chat.', 'NSPhotoLibraryAddUsageDescription' => 'To save the pictures you make of your walks.',
  'NSMicrophoneUsageDescription' => 'To record a voice message in a chat.', 'NSCalendarsUsageDescription' => 'To add a walk with friends to your calendar.', 'NSCalendarsWriteOnlyAccessUsageDescription' => 'To add a walk with friends to your calendar.',
  'CFBundleLocalizations' => %w[en fa it de nl], 'UISupportedInterfaceOrientations' => ['UIInterfaceOrientationPortrait'], 'CFBundleURLTypes' => [{ 'CFBundleURLName' => 'com.decelio.breath', 'CFBundleURLSchemes' => ['breath'] }])
Xcodeproj::Plist.write_to_path(p, pl)
ic = Dir["#{app}/Assets.xcassets/AppIcon.appiconset/*.png"].first; system('sips', '-s', 'format', 'jpeg', '-z', '1024', '1024', 'assets/icon-only.png', '--out', '/tmp/i.jpg') && system('sips', '-s', 'format', 'png', '/tmp/i.jpg', '--out', ic)   # through JPEG: an app icon may not have a transparent layer
Dir["#{app}/Assets.xcassets/Splash.imageset/*.png"].each { |s| FileUtils.cp('assets/splash.png', s) }
puts "Breath #{ver} (#{build})"
