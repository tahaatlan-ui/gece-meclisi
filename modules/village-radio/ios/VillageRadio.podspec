Pod::Spec.new do |s|
  s.name = 'VillageRadio'
  s.version = '1.0.0'
  s.summary = 'Crimson Village voice transport'
  s.homepage = 'https://github.com/tahaatlan-ui/gece-meclisi'
  s.license = { :type => 'Proprietary' }
  s.author = 'Gece Meclisi'
  s.source = { :git => s.homepage + '.git' }
  s.platform = :ios, '16.0'
  s.static_framework = true
  s.swift_version = '5.9'
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
  s.frameworks = 'AVFoundation', 'AudioToolbox'
end
