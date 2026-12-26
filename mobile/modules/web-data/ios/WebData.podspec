Pod::Spec.new do |s|
  s.name           = 'WebData'
  s.version        = '1.0.0'
  s.summary        = 'Clears what the sites left in the browser of the app'
  s.author         = ''
  s.homepage       = 'https://example.invalid'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.swift_version = '5.9'
end
