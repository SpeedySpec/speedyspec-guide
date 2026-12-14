<?php
function the_content( $more = null ) {
	$content = get_the_content( $more );
	echo apply_filters( 'the_content', $content );
}
