<?php
// Applies the markup to header data already read: the name links to the plugin's address, and tags a plugin may not use are removed.
// A worker has no plugin folders yet, so this example names them when nothing has.
defined( 'WP_CONTENT_DIR' ) || define( 'WP_CONTENT_DIR', sys_get_temp_dir() . '/guide-content' );
defined( 'WP_PLUGIN_DIR' ) || define( 'WP_PLUGIN_DIR', sys_get_temp_dir() . '/guide-plugins' );
defined( 'WPMU_PLUGIN_DIR' ) || define( 'WPMU_PLUGIN_DIR', sys_get_temp_dir() . '/guide-mu-plugins' );
$data = array(
	'Name'        => 'Guide <em>Markup</em><script>x()</script>',
	'PluginURI'   => 'https://example.org/markup',
	'Description' => 'A demo.',
	'Author'      => 'Ann',
	'AuthorURI'   => '',
	'Version'     => '1.0',
	'TextDomain'  => '',
	'DomainPath'  => '',
);
$marked = _get_plugin_data_markup_translate( 'guide-markup/guide-markup.php', $data, true, false );
return array( $marked['Title'], $marked['Name'], $marked['Description'] );
