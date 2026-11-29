<?php
// A type with no meta table (no $wpdb->{$type}meta) gives false, on WordPress and on the runtime.
global $wpdb;
// wp-settings.php sets the table prefix; the runtime side runs no wp-settings.php, so the example sets it there.
if ( '' === $wpdb->prefix ) {
	$wpdb->set_prefix( 'wp_' );
}
return get_meta_sql( array( array( 'key' => 'color', 'value' => 'red' ) ), 'nonexistent', $wpdb->posts, 'ID' );
