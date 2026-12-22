<?php
function fixture_spawn_cron( $cron_url ) {
	$args = array(
		/** This filter is documented in wp-includes/class-wp-http-streams.php */
		'sslverify' => apply_filters( 'https_local_ssl_verify', false, $cron_url ),
	);
	return $args;
}
