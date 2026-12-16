<?php
// Functions that call a string or array callback they're given: the callback is a dependency of the caller.
class Sorter {
	public function sort( $a ) {
		usort( $a, array( $this, 'compare' ) );
		return $a;
	}
	public function compare( $x, $y ) {
		return $x <=> $y;
	}
}
function cleans( $text, $ids ) {
	$text = preg_replace_callback( '/x/', '_cleans_callback', $text );
	$ids  = array_map( 'absint', $ids );
	$ids  = array_filter( $ids, '_validate_id' );
	array_walk( $ids, 'Sorter::compare' );
	$text = preg_replace_callback_array( array( '/y/' => 'y_callback', '/z/' => array( 'Sorter', 'compare' ) ), $text );
	return map_deep( $text, 'trim_it' );
}
function variable_callback( $cb, $ids ) {
	// Not a literal: nothing to resolve, and nothing is reported.
	return array_map( $cb, $ids );
}
