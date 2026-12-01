<?php
// old_slug_redirect_url filters the link before wp_old_slug_redirect() sends it, with a 301; wp_redirect() here throws
// instead of sending, so the example can show where it would go.
function guide_tag_old_slug_link( $link ) {
	return add_query_arg( 'from', 'old-slug', $link );
}
function guide_show_old_slug_redirect( $location, $status ) {
	throw new RuntimeException( "$status to $location" );
}
$id = wp_insert_post( array( 'post_title' => 'Hello', 'post_status' => 'publish' ) );
update_option( 'permalink_structure', '/%postname%/' );
$GLOBALS['wp_rewrite']->init();
wp_update_post( array( 'ID' => $id, 'post_name' => 'hello-again' ) );
add_filter( 'old_slug_redirect_url', 'guide_tag_old_slug_link' );
add_filter( 'wp_redirect', 'guide_show_old_slug_redirect', 10, 2 );
guide_go( '/hello/' );
try {
	wp_old_slug_redirect();
	$answer = 'no redirect';
} catch ( RuntimeException $e ) {
	$answer = $e->getMessage();
}
remove_filter( 'old_slug_redirect_url', 'guide_tag_old_slug_link' );
remove_filter( 'wp_redirect', 'guide_show_old_slug_redirect', 10 );
return $answer;
