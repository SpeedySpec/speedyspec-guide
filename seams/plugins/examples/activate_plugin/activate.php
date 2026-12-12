<?php
// Activating a plugin loads it, fires its activation hooks and adds it to active_plugins; the answer is null.
$folder = WP_PLUGIN_DIR . '/guide-activate';
mkdir( $folder, 0777, true );
file_put_contents( $folder . '/guide-activate.php', "<?php\n/*\n * Plugin Name: Guide Activate\n */\n" );

$GLOBALS['guide_log'] = array();
function guide_log_activate_plugin( $plugin, $network_wide ) {
	$GLOBALS['guide_log'][] = array( 'activate_plugin', $plugin, $network_wide );
}
function guide_log_activate_this_plugin( $network_wide ) {
	$GLOBALS['guide_log'][] = array( 'activate_{plugin}', $network_wide );
}
function guide_log_activated_plugin( $plugin, $network_wide ) {
	$GLOBALS['guide_log'][] = array( 'activated_plugin', $plugin, $network_wide );
}
add_action( 'activate_plugin', 'guide_log_activate_plugin', 10, 2 );
add_action( 'activate_guide-activate/guide-activate.php', 'guide_log_activate_this_plugin' );
add_action( 'activated_plugin', 'guide_log_activated_plugin', 10, 2 );

$result = activate_plugin( 'guide-activate/guide-activate.php' );
$active = get_option( 'active_plugins' );
// A second activation finds the plugin active and fires nothing.
$GLOBALS['guide_log'][] = 'again';
$again = activate_plugin( 'guide-activate/guide-activate.php' );

remove_action( 'activate_plugin', 'guide_log_activate_plugin', 10 );
remove_action( 'activate_guide-activate/guide-activate.php', 'guide_log_activate_this_plugin' );
remove_action( 'activated_plugin', 'guide_log_activated_plugin', 10 );
unlink( $folder . '/guide-activate.php' );
rmdir( $folder );
return array( $result, $active, $again, $GLOBALS['guide_log'] );
