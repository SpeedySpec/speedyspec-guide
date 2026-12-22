<?php
function fixture_ability_content( $post ) {
	/** This filter is documented in wp-includes/post-template.php */
	$content = apply_filters( 'the_content', $post->post_content );
	return $content;
}
