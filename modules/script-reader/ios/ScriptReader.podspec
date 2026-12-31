Pod::Spec.new do |s|
  s.name = 'ScriptReader'
  s.version = '1.0.0'
  s.summary = 'Local SceneReady PDF text extraction'
  s.author = 'SceneReady'
  s.homepage = 'https://www.westminsteru.edu'
  s.license = 'Private'
  s.source = { :path => '.' }
  s.platform = :ios, '16.4'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
  s.frameworks = 'PDFKit'
end
