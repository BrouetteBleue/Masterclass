Pod::Spec.new do |s|
  s.name           = 'Documents'
  s.version        = '1.0.0'
  s.summary        = 'Draws the pages of PDF files'
  s.author         = ''
  s.homepage       = 'https://example.invalid'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
  s.swift_version = '5.9'
end
