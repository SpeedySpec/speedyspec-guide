<?php
function fixture_updater_check( $url ) {
	$args = array(
		/** This filter is documented in wp-includes/class-wp-http-streams.php */
		'sslverify' => apply_filters( 'https_local_ssl_verify', false, $url ),
	);
	/**
	 * Fires after the fixture updater checks a URL.
	 *
	 * @since 1.0.0
	 */
	do_action( 'fixture_updater_checked', $url );
	return $args;
}
