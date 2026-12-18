<?php
// With no user system loaded, a stand-in current_user_can() says no, as WordPress does for a visitor; where one is loaded, no one is logged in, so it says no too.
if ( ! function_exists( 'current_user_can' ) ) {
	function current_user_can( $capability ) {
		return false;
	}
}
kses_init();
return has_filter( 'content_save_pre', 'wp_filter_post_kses' );
