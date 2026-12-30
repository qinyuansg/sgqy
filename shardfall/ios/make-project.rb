# Writes SHARDFALL.xcodeproj. Only needed after a change of this file: gem install xcodeproj && ruby ios/make-project.rb
require 'xcodeproj'
here = File.expand_path(__dir__)
project = Xcodeproj::Project.new(File.join(here, 'SHARDFALL.xcodeproj'), false, 77)
project.root_object.attributes = { 'LastUpgradeCheck' => '2600', 'BuildIndependentTargetsInParallel' => '1' }
project.root_object.known_regions = %w[en zh-Hans Base]
target = project.new_target(:application, 'SHARDFALL', :ios, '15.0', nil, :swift)
target.frameworks_build_phase.clear
project.frameworks_group.remove_from_project

folder = project.new(Xcodeproj::Project::Object::PBXFileSystemSynchronizedRootGroup)      # everything in SHARDFALL/ belongs to the app
folder.path = 'SHARDFALL'
folder.source_tree = '<group>'
pages = project.new(Xcodeproj::Project::Object::PBXFileSystemSynchronizedBuildFileExceptionSet)     # but the pages go through copy-game.sh
pages.target = target
pages.membership_exceptions = %w[web/index.html web/ios.js web/privacy.html]
folder.exceptions << pages
project.main_group.children.unshift(folder)
target.file_system_synchronized_groups << folder
%w[Info.plist copy-game.sh].each { |f| project.main_group.new_file(f) }

copy = target.new_shell_script_build_phase('Copy the game')
copy.shell_script = "/bin/sh \"$SRCROOT/copy-game.sh\"\n"
copy.always_out_of_date = '1'

project.build_configurations.each do |c|
  c.build_settings.merge!('SWIFT_VERSION' => '5.0', 'IPHONEOS_DEPLOYMENT_TARGET' => '15.0', 'ENABLE_USER_SCRIPT_SANDBOXING' => 'NO')
end
target.build_configurations.each do |c|
  c.build_settings = {
    'ASSETCATALOG_COMPILER_APPICON_NAME' => 'AppIcon', 'ASSETCATALOG_COMPILER_GENERATE_SWIFT_ASSET_SYMBOL_EXTENSIONS' => 'NO', 'CODE_SIGN_STYLE' => 'Automatic', 'CURRENT_PROJECT_VERSION' => '1', 'DEVELOPMENT_TEAM' => '',
    'GENERATE_INFOPLIST_FILE' => 'NO', 'INFOPLIST_FILE' => 'Info.plist', 'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks'],
    'MARKETING_VERSION' => '1.0', 'PRODUCT_BUNDLE_IDENTIFIER' => 'com.example.shardfall', 'PRODUCT_NAME' => '$(TARGET_NAME)', 'SDKROOT' => 'iphoneos',
    'SUPPORTED_PLATFORMS' => 'iphoneos iphonesimulator', 'SUPPORTS_MACCATALYST' => 'NO', 'TARGETED_DEVICE_FAMILY' => '1'
  }
  c.build_settings['SWIFT_ACTIVE_COMPILATION_CONDITIONS'] = 'DEBUG' if c.name == 'Debug'
  c.build_settings['SWIFT_OPTIMIZATION_LEVEL'] = '-Onone' if c.name == 'Debug'
end
project.files.select { |f| f.path.to_s.end_with?('Foundation.framework') }.each(&:remove_from_project)
project.root_object.preferred_project_object_version = '77'
project.save
scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(target, nil)
scheme.save_as(project.path, 'SHARDFALL', true)
puts "#{project.path}: #{project.objects.count} objects"
