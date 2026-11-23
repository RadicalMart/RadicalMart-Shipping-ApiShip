/*
 * @package     RadicalMart Shipping ApiShip Plugin
 * @subpackage  plg_radicalmart_shipping_apiship
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

import JoomlaAjax from "../utils/joomla-ajax.es6";
import MessagesService from "../utils/messages.es6";
import {ClassLoaderUtil} from "../utils/class-loader.es6";
import {ElementsUtil} from "../utils/elements.es6";
import {EventsUtil} from "../utils/events.es6";

class RadicalMartShippingApiShipAdministratorOrderActionButton {
	initialize = false;

	initialization(el_button) {
		if (this.initialize) {
			return;
		}

		this.attribute = 'radicalmart-shipping-apiship-order-actions';
		this.el_button = el_button;
		this.messages = new MessagesService({prefix: 'ApiShip', owner: this});
		this.order_id = parseInt(el_button.getAttribute('data-order_id'), 10);
		this.action = ElementsUtil.getAttributeValue(el_button, this.attribute);
		this.context = el_button.getAttribute('data-context');

		let options = Joomla.getOptions('plg_radicalmart_shipping_apiship.administrator.order.actions');
		if (!this.order_id || !options?.controller) {
			return;
		}

		try {
			this.ajax = new JoomlaAjax(options.controller, false);
			el_button.addEventListener('click', (event) => {
				event.preventDefault();
				this.execute().then();
			});

			this.initialize = true;
			EventsUtil.triggerCustomEvent('onRadicalMartShippingApiShipAdministratorOrderActionButtonAfterInitialization',
				{instance: this}, el_button, this.constructor.name);
		} catch (error) {
			this.messages.error(error);
		}
	}

	async execute() {
		this.messages.loader();
		this.el_button.setAttribute('disabled', '');

		try {
			let response = await this.ajax.sendAjax('executeOrderAction', {
				order_id: this.order_id,
				action: this.action,
				context: this.context
			});
			if (response.messages) {
				response.messages.forEach((message) => {
					this.messages.success(message, true);
				});
			}

			if (this.context === 'com_radicalmart.order' && response.set_data) {
				Object.keys(response.set_data).forEach((field) => {
					let name = 'jform[shipping][' + field + ']',
						value = response.set_data[field];
					if (value !== null && typeof value === 'object') {
						Object.keys(value).forEach((sub_field) => {
							this.setFieldValue(name + '[' + sub_field + ']', value[sub_field]);
						});
					} else {
						this.setFieldValue(name, value);
					}
				});
			} else if (this.context === 'com_radicalmart.orders') {
				window.location.reload();
			}
		} catch (error) {
			this.messages.error(error);
		} finally {
			this.messages.loader(false);
			this.el_button.removeAttribute('disabled');
		}
	}

	setFieldValue(name, value) {
		let el_field = document.querySelector('[name="' + name + '"]');
		if (el_field) {
			el_field.value = value;
		}
	}
}

// Loader
document.addEventListener('DOMContentLoaded', () => {
	ClassLoaderUtil.toElements(
		ElementsUtil.getElementsByAttribute('radicalmart-shipping-apiship-order-actions'),
		RadicalMartShippingApiShipAdministratorOrderActionButton
	).forEach((item) => {
		item.instance.initialization(item.target);
	});
});
