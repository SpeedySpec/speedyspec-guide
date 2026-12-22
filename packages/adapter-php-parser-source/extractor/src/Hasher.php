<?php

declare(strict_types=1);

namespace Guide\Extractor;

use PhpParser\Node;
use PhpParser\NodeTraverser;
use PhpParser\NodeVisitor\CloningVisitor;
use PhpParser\NodeVisitorAbstract;

/** Hashes a node's code with comments and formatting removed, so only a change in code changes the hash. It strips the comments from a copy: the collector reads them afterwards ("This filter is documented in …"). */
final class Hasher {
	public function __construct( private readonly Printer $printer ) {}

	public function hash( Node $node ): string {
		$traverser = new NodeTraverser( new CloningVisitor(), new class() extends NodeVisitorAbstract {
			public function enterNode( Node $node ) {
				$node->setAttribute( 'comments', array() );
				return null;
			}
		} );
		return hash( 'sha256', $this->printer->prettyPrint( $traverser->traverse( array( $node ) ) ) );
	}
}
