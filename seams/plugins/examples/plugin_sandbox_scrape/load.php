<?php
// The plugin file is loaded with WP_SANDBOX_SCRAPING defined, which a plugin can test; nothing is activated.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$folder = WP_PLUGIN_DIR . '/guide-scrape';
mkdir( $folder, 0777, true );
file_put_contents(
	$folder . '/guide-scrape.php',
	"<?php\n/*\n * Plugin Name: Guide Scrape\n */\ndefine( 'GUIDE_SCRAPE_SAW_SANDBOX', defined( 'WP_SANDBOX_SCRAPING' ) && WP_SANDBOX_SCRAPING );\n"
);
$before = defined( 'WP_SANDBOX_SCRAPING' );
$result = plugin_sandbox_scrape( 'guide-scrape/guide-scrape.php' );
$answer = array( $before, $result, GUIDE_SCRAPE_SAW_SANDBOX, WP_SANDBOX_SCRAPING );
unlink( $folder . '/guide-scrape.php' );
rmdir( $folder );
@rmdir( WP_PLUGIN_DIR );
return $answer;
