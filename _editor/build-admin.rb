require 'tmpdir'
require 'fileutils'
require 'jekyll'

# Only the Worker receives the authenticated editor. Keep the regular _site intact.
ENV['JEKYLL_ENV'] = 'admin'
Dir.mktmpdir('blog-admin') do |temp|
  Jekyll::Site.new(Jekyll.configuration('destination' => temp, 'quiet' => true)).process
  files = %w[admin/index.html admin/editor/index.html admin/private/index.html
             assets/css/tokyo.css assets/css/tokyo-pages.css assets/css/tokyo-motion.css assets/css/editor.css
             assets/js/darkmode.js assets/js/language-toggle.js
             assets/editor/editor.js assets/editor/math.css assets/editor/licenses.txt
             assets/tokyo/galmuri11-bold.woff2 assets/tokyo/jersey-10.woff2
             assets/tokyo/Galmuri-LICENSE.txt assets/tokyo/Jersey-10-LICENSE.txt
             assets/tokyo/kasane-teto.svg assets/tokyo/teto-192.png assets/tokyo/search.svg assets/tokyo/globe.svg
             assets/tokyo/sun.svg assets/tokyo/moon.svg]
  files.each do |file|
    target = File.join(__dir__, '.admin', file)
    FileUtils.mkdir_p(File.dirname(target))
    FileUtils.cp(File.join(temp, file), target)
  end
end
